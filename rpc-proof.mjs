/** Live Arc testnet lookup. Same-endpoint consistency only; no signing or broadcast. */
import {inspectReceipt,ARC_CHAIN_ID} from './verifier.mjs';
export const RPC_URL='https://rpc.testnet.arc.io';
const hashPattern=/^0x[0-9a-f]{64}$/i;
function hash(v,label){if(typeof v!=='string'||!hashPattern.test(v))throw Error(label+': invalid hash');return v.toLowerCase()}
function quantity(v,label){if(typeof v!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v))throw Error(label+': invalid RPC quantity');return BigInt(v)}
export function verifyBlockMembership(receipt,block){
 const tx=hash(receipt?.transactionHash,'receipt transaction');
 const claimed=hash(receipt?.blockHash,'receipt block');
 const height=quantity(receipt?.blockNumber,'receipt block number');
 const index=quantity(receipt?.transactionIndex,'receipt transaction index');
 if(!block||typeof block!=='object')throw Error('Block unavailable from this RPC');
 if(hash(block.hash,'returned block')!==claimed)throw Error('Block hash mismatch at receipt height');
 if(quantity(block.number,'returned block number')!==height)throw Error('Block height mismatch');
 if(!Array.isArray(block.transactions))throw Error('Block transaction list unavailable');
 if(index>=BigInt(block.transactions.length))throw Error('Receipt transaction index outside block');
 const hashes=block.transactions.map(t=>hash(t,'block transaction'));
 if(hashes[Number(index)]!==tx)throw Error('Receipt transaction missing at claimed block index');
 if(hashes.filter(t=>t===tx).length!==1)throw Error('Duplicate transaction hash in block');
 return {status:'same RPC block membership matched',blockHash:claimed,blockNumber:height.toString(),transactionIndex:index.toString(),blockTransactionCount:hashes.length,limitation:'The same RPC reported the receipt and block by height. This is a consistency check, not independent consensus, cryptographic inclusion proof, finality guarantee or off-chain payment verification.'};
}
export function createRpc({fetcher=globalThis.fetch,signal}={}){
 let id=0;
 return async(method,params=[])=>{
  const requestId=++id;
  const response=await fetcher(RPC_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:requestId,method,params}),signal});
  if(!response.ok)throw Error('RPC HTTP status '+response.status);
  const payload=await response.json();
  if(!payload||payload.jsonrpc!=='2.0'||payload.id!==requestId||payload.error||!Object.hasOwn(payload,'result'))throw Error('Invalid or failed JSON-RPC response');
  return payload.result;
 };
}
export async function inspectLiveReceipt(inputHash,{fetcher=globalThis.fetch,signal}={}){
 const expectedHash=hash(inputHash,'transaction hash');
 const rpc=createRpc({fetcher,signal:signal??AbortSignal.timeout(15000)});
 const [chain,receipt]=await Promise.all([rpc('eth_chainId'),rpc('eth_getTransactionReceipt',[expectedHash])]);
 if(quantity(chain,'chain ID')!==ARC_CHAIN_ID)throw Error('RPC is not Arc testnet');
 if(!receipt)throw Error('Receipt unavailable from this endpoint; not proof transaction never happened');
 const result=inspectReceipt(receipt,{expectedHash,chainId:chain,networkVerified:true});
 const block=await rpc('eth_getBlockByNumber',[receipt.blockNumber,false]);
 const membership=verifyBlockMembership(receipt,block);
 return {receipt,result:{...result,rpcEvidence:{endpoint:RPC_URL,observedAt:new Date().toISOString(),...membership}}};
}
