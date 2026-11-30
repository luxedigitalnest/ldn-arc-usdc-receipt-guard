/** Read-only Arc testnet USDC receipt inspection. No private keys or broadcasts. */
export const ARC_CHAIN_ID = 5042002n;
export const NATIVE_USDC = '0xfffffffffffffffffffffffffffffffffffffffe';
export const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const HEX = /^0x[0-9a-fA-F]+$/;
function assertHex(value, bytes, label) {
  if(typeof value !== 'string' || value.length !== 2 + 2 * bytes || !HEX.test(value))
    throw new Error(label + ': invalid hex');
  return value.toLowerCase();
}
function parseQuantity(value, label) {
  if(typeof value !== 'string' || !/^0x[0-9a-fA-F]+$/.test(value))
    throw new Error(label + ': invalid quantity');
  return BigInt(value);
}
function wordAddress(topic) {
  const value = assertHex(topic, 32, 'indexed address');
  if(!/^0{24}/.test(value.slice(2))) throw new Error('address contains nonzero upper bytes');
  return '0x' + value.slice(-40);
}
function decimal18(n) {
  const factor = 10n ** 18n;
  const fraction = (n % factor).toString().padStart(18, '0').replace(/0+$/, '');
  return (n / factor).toString() + (fraction ? '.' + fraction : '');
}
export function inspectReceipt(receipt, {chainId = ARC_CHAIN_ID, expectedHash, networkVerified = false} = {}) {
  if(!receipt || typeof receipt !== 'object' || Array.isArray(receipt))
    throw new Error('receipt must be an object');
  const network = typeof chainId === 'bigint' ? chainId : parseQuantity(chainId, 'chain ID');
  if(network !== ARC_CHAIN_ID) throw new Error('wrong chain ID (expected Arc testnet 5042002)');
  const hash = assertHex(receipt.transactionHash, 32, 'transaction hash');
  if(expectedHash && hash !== assertHex(expectedHash, 32, 'expected hash'))
    throw new Error('transaction hash mismatch');
  if(parseQuantity(receipt.status, 'status') !== 1n)
    throw new Error('receipt not successful');
  const blockHash = assertHex(receipt.blockHash, 32, 'block hash');
  const height = parseQuantity(receipt.blockNumber, 'block number');
  if(!Array.isArray(receipt.logs)) throw new Error('receipt.logs must be array');
  const seen = new Set(), transfers = [];
  for(const log of receipt.logs) {
    if(!log || typeof log !== 'object') throw new Error('malformed log');
    if(typeof log.address !== 'string' || log.address.toLowerCase() !== NATIVE_USDC) continue;
    if(!Array.isArray(log.topics) || log.topics.length !== 3 ||
       String(log.topics[0]).toLowerCase() !== TRANSFER_TOPIC) continue;
    if(log.removed === true) continue;
    if(log.transactionHash && assertHex(log.transactionHash, 32, 'log tx hash') !== hash)
      throw new Error('log belongs to another transaction');
    if(log.blockHash && assertHex(log.blockHash, 32, 'log block hash') !== blockHash)
      throw new Error('log block mismatch');
    const index = parseQuantity(log.logIndex, 'log index');
    const key = hash + ':' + index;
    if(seen.has(key)) throw new Error('duplicate log index');
    seen.add(key);
    const raw = BigInt(assertHex(log.data, 32, 'transfer amount'));
    transfers.push({
      logIndex: index.toString(), from: wordAddress(log.topics[1]), to: wordAddress(log.topics[2]),
      rawUnits: raw.toString(), usdc: decimal18(raw)
    });
  }
  return {
    network: 'Arc testnet (claimed scope)', chainId: ARC_CHAIN_ID.toString(),
    chainIdEvidence: networkVerified ? 'Live RPC eth_chainId independently checked' : 'Offline caller-supplied receipt; network origin not independently authenticated',
    transactionHash: hash, blockHash, blockNumber: height.toString(),
    receiptStatus: 'success', transferCount: transfers.length, transfers,
    limitations: 'Native EIP-7708 USDC Transfer events (18 decimals) only. Do not separately count ERC20-interface Transfer events or native value as additional USDC. Testnet assets are not money; a receipt does not prove external payment or payout.'
  };
}
