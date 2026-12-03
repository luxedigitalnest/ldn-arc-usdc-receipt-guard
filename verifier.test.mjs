import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectReceipt, NATIVE_USDC, TRANSFER_TOPIC} from './verifier.mjs';
const H = '0x' + 'ab'.repeat(32), B = '0x' + 'cd'.repeat(32);
const from = '11'.repeat(20), to = '22'.repeat(20);
const topic = a => '0x' + '0'.repeat(24) + a;
function transfer(n = 9678436000000000000n, idx = '0xa') {
  return {address:NATIVE_USDC, topics:[TRANSFER_TOPIC,topic(from),topic(to)],
    data:'0x'+n.toString(16).padStart(64,'0'),logIndex:idx,transactionHash:H,blockHash:B};
}
function receipt(){return {transactionHash:H,blockHash:B,blockNumber:'0x46b1ff4',status:'0x1',logs:[transfer()]};}
function inspect(r=receipt(),options){return inspectReceipt(r,options);}
test('native EIP-7708 18 decimals',()=>{let x=inspect();assert.equal(x.transfers[0].usdc,'9.678436');assert.equal(x.transferCount,1)});
test('zero amount',()=>{let r=receipt();r.logs=[transfer(0n)];assert.equal(inspect(r).transfers[0].usdc,'0')});
test('one micro USDC',()=>{let r=receipt();r.logs=[transfer(1000000000000n)];assert.equal(inspect(r).transfers[0].usdc,'0.000001')});
test('exact large bigint',()=>{let r=receipt();r.logs=[transfer(123456789012345678901234000000000000000n)];assert.equal(inspect(r).transfers[0].usdc,'123456789012345678901.234')});
test('unrelated token ignored',()=>{let r=receipt();r.logs.unshift({...transfer(),address:'0x'+'f'.repeat(40),logIndex:'0x9'});assert.equal(inspect(r).transferCount,1)});
test('other event ignored',()=>{let r=receipt();r.logs.unshift({...transfer(),topics:['0x'+'f'.repeat(64)],logIndex:'0x9'});assert.equal(inspect(r).transferCount,1)});
test('wrong chain rejected',()=>assert.throws(()=>inspect(receipt(),{chainId:1n}),/wrong chain/));
test('failed receipt rejected',()=>{let r=receipt();r.status='0x0';assert.throws(()=>inspect(r),/not successful/)});
test('mismatched hash rejected',()=>assert.throws(()=>inspect(receipt(),{expectedHash:B}),/mismatch/));
test('duplicate log index rejected',()=>{let r=receipt();r.logs=[transfer(),transfer()];assert.throws(()=>inspect(r),/duplicate/ )});
test('incorrect tx hash in event rejected',()=>{let r=receipt();r.logs=[{...transfer(),transactionHash:B}];assert.throws(()=>inspect(r),/another transaction/)});
test('incorrect block in event rejected',()=>{let r=receipt();r.logs=[{...transfer(),blockHash:H}];assert.throws(()=>inspect(r),/block mismatch/)});
test('bad indexed address rejected',()=>{let r=receipt();r.logs=[{...transfer(),topics:[TRANSFER_TOPIC,'0x'+'11'.repeat(32),topic(to)]}];assert.throws(()=>inspect(r),/upper bytes/)});
test('bad log index rejected',()=>{let r=receipt();r.logs=[{...transfer(),logIndex:'7'}];assert.throws(()=>inspect(r),/log index/)});
test('missing receipt rejected',()=>assert.throws(()=>inspect(null),/receipt must/));
test('bad block hash rejected',()=>{let r=receipt();r.blockHash='bad';assert.throws(()=>inspect(r),/block hash/)});
test('removed log ignored',()=>{let r=receipt();r.logs=[{...transfer(),removed:true}];assert.equal(inspect(r).transferCount,0)});
test('empty logs accepted',()=>{let r=receipt();r.logs=[];assert.equal(inspect(r).transferCount,0)});
test('nonpayment scope is explicit',()=>assert.match(inspect().limitations,/not money/));

test('offline receipt explicitly unauthenticated',()=>assert.match(inspect().chainIdEvidence,/not independently authenticated/));
test('live network evidence explicitly identified',()=>assert.match(inspect(receipt(),{networkVerified:true}).chainIdEvidence,/eth_chainId/));

import './rpc-proof.test.mjs';
