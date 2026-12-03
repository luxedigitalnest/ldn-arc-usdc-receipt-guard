import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyBlockMembership,inspectLiveReceipt,createRpc,RPC_URL} from './rpc-proof.mjs';
import {NATIVE_USDC,TRANSFER_TOPIC} from './verifier.mjs';
const T='0x'+'ab'.repeat(32), B='0x'+'cd'.repeat(32), O='0x'+'ef'.repeat(32);
const receipt=()=>({transactionHash:T,transactionIndex:'0x1',blockHash:B,blockNumber:'0x7b',status:'0x1',logs:[{address:NATIVE_USDC,topics:[TRANSFER_TOPIC,'0x'+'0'.repeat(24)+'11'.repeat(20),'0x'+'0'.repeat(24)+'22'.repeat(20)],data:'0x'+(1000000000000000000n).toString(16).padStart(64,'0'),logIndex:'0x0',blockHash:B,transactionHash:T}]});
const block=()=>({hash:B,number:'0x7b',transactions:[O,T]});
function mock({chain='0x4cef52',r=receipt(),b=block(),alter}={}){
 const seen=[];
 const fetcher=async(url,options)=>{
 assert.equal(url,RPC_URL);assert.equal(options.method,'POST');
 const p=JSON.parse(options.body);seen.push(p);
 let result;
 if(p.method==='eth_chainId')result=chain;
 else if(p.method==='eth_getTransactionReceipt'){assert.deepEqual(p.params,[T]);result=r}
 else if(p.method==='eth_getBlockByNumber'){assert.deepEqual(p.params,['0x7b',false]);result=b}
 else throw Error('unexpected RPC '+p.method);
 const response={jsonrpc:'2.0',id:p.id,result};
 return {ok:true,json:async()=>alter?alter(response,p):response};
 };
 return {fetcher,seen};
}
test('exact membership',()=>{let x=verifyBlockMembership(receipt(),block());assert.equal(x.transactionIndex,'1');assert.equal(x.blockTransactionCount,2);assert.match(x.limitation,/not independent/)});
test('wrong block hash',()=>assert.throws(()=>verifyBlockMembership(receipt(),{...block(),hash:O}),/hash mismatch/));
test('wrong height',()=>assert.throws(()=>verifyBlockMembership(receipt(),{...block(),number:'0x7c'}),/height mismatch/));
test('missing block',()=>assert.throws(()=>verifyBlockMembership(receipt(),null),/unavailable/));
test('wrong transaction at index',()=>assert.throws(()=>verifyBlockMembership(receipt(),{...block(),transactions:[T,O]}),/missing/));
test('out-of-range transaction index',()=>assert.throws(()=>verifyBlockMembership({...receipt(),transactionIndex:'0x2'},block()),/outside/));
test('noncanonical quantity',()=>assert.throws(()=>verifyBlockMembership({...receipt(),transactionIndex:'0x01'},block()),/invalid RPC quantity/));
test('missing index',()=>assert.throws(()=>verifyBlockMembership({...receipt(),transactionIndex:undefined},block()),/invalid RPC quantity/));
test('duplicate tx hash',()=>assert.throws(()=>verifyBlockMembership(receipt(),{...block(),transactions:[T,T]}),/Duplicate/));
test('bad transaction array',()=>assert.throws(()=>verifyBlockMembership(receipt(),{...block(),transactions:[O,{hash:T}]}),/invalid hash/));
test('live lookup includes consistent block and original transfers',async()=>{const {fetcher,seen}=mock({chain:'0x'+(5042002).toString(16)});const x=await inspectLiveReceipt(T,{fetcher});assert.equal(x.result.transfers[0].usdc,'1');assert.equal(x.result.rpcEvidence.status,'same RPC block membership matched');assert.equal(seen.length,3);assert.equal(new Set(seen.map(p=>p.id)).size,3)});
test('wrong chain rejects before block query',async()=>{const {fetcher,seen}=mock({chain:'0x1'});await assert.rejects(inspectLiveReceipt(T,{fetcher}),/not Arc/);assert.equal(seen.length,2)});
test('missing receipt cannot verify',async()=>{const {fetcher}=mock({chain:'0x'+(5042002).toString(16),r:null});await assert.rejects(inspectLiveReceipt(T,{fetcher}),/Receipt unavailable/)});
test('RPC error or mismatched ID cannot pass',async()=>{const {fetcher}=mock({chain:'0x'+(5042002).toString(16),alter:r=>({...r,id:999})});await assert.rejects(inspectLiveReceipt(T,{fetcher}),/JSON-RPC/)});
test('live changed block cannot pass',async()=>{const {fetcher}=mock({chain:'0x'+(5042002).toString(16),b:{...block(),hash:O}});await assert.rejects(inspectLiveReceipt(T,{fetcher}),/hash mismatch/)});
test('RPC HTTP failure',async()=>await assert.rejects(createRpc({fetcher:async()=>({ok:false,status:429})})('eth_chainId'),/429/));
test('invalid input fails without network',async()=>await assert.rejects(inspectLiveReceipt('bad',{fetcher:()=>{throw Error('unexpected fetch')}}),/invalid hash/));
