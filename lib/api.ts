import { getCache, setCache, FALLBACK_STATS, FALLBACK_VALIDATORS } from './redis';

export const RPC_URL = "https://rpc.quantachain.org";

export interface NetworkStats {
  chain_length: number;
  total_transactions: number;
  current_epoch: number;
  current_session?: number;
  blocks_until_next_session?: number;
  mining_reward: number;
  total_supply: number;
  circulating_supply?: number;
  active_validator_count?: number;
  validator_count?: number;
  total_staked?: number;
  tps?: number;
  pending_transactions: number;
}

export interface Block {
  index: number;
  timestamp: number;
  transactions: Transaction[];
  previous_hash: string;
  hash: string;
  merkle_root: string;
  state_root: string;
  // BFT consensus fields
  epoch: number;
  bft_round: number;
  proposer: string;
  bft_signatures: any[];
  bft_signers: string[];
}

export interface Transaction {
  sender: string;
  recipient: string;
  amount: number;
  fee: number;
  nonce: number;
  signature: string;
  public_key: string;
  tx_type?: any;
  lock_time?: number;
  sig_scheme?: any;
  network_id?: number;
  payload?: any;
}


export async function fetchStats(): Promise<NetworkStats | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/stats`, {
      next: { revalidate: 10 },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data: NetworkStats = await res.json();
      if (data && data.chain_length > 0) {
        await setCache('quascan:stats', data);
        return data;
      }
    }
  } catch (error) {
    console.warn("RPC stats offline, using persistent cache:", (error as any)?.message || error);
  }

  // Fallback to Redis cache or default seeded stats
  const cached = await getCache<NetworkStats>('quascan:stats');
  if (cached && cached.chain_length > 0) {
    return cached;
  }
  return FALLBACK_STATS;
}

export async function fetchBlock(height: number): Promise<Block | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/block/${height}`, {
      next: { revalidate: 60 }, // Blocks don't change, cache longer
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data: Block = await res.json();
      if (data) {
        await setCache(`quascan:block:${height}`, data);
        return data;
      }
    }
  } catch (error) {
    console.warn(`RPC block at ${height} offline, using cache:`, (error as any)?.message || error);
  }

  return await getCache<Block>(`quascan:block:${height}`);
}

export async function fetchLatestBlocks(count: number = 10): Promise<Block[]> {
  try {
    const res = await fetch(`${RPC_URL}/api/blocks/latest?count=${count}`, {
      next: { revalidate: 10 },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      const blocks: Block[] = data.blocks || [];
      if (blocks.length > 0) {
        await setCache('quascan:latest_blocks', blocks);
        return blocks;
      }
    }
  } catch (error) {
    console.warn("RPC blocks offline, using persistent cache:", (error as any)?.message || error);
  }

  const cached = await getCache<Block[]>('quascan:latest_blocks');
  return cached || [];
}

export interface LockedBalance {
  amount_microunits: number;
  amount_qua: number;
  unlock_height: number;
}

export interface AddressInfo {
  address: string;
  balance_microunits: number;
  balance_qua: number;
  total_balance_microunits: number;
  total_balance_qua: number;
  nonce: number;
  locked_balances: LockedBalance[];
}

export async function fetchAddressInfo(address: string): Promise<AddressInfo | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/address/${address}`, {
      cache: 'no-store', // Balance must always be live — never serve a cached null
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error(`Failed to fetch address info for ${address}`, error);
    return null;
  }
}

export interface AddressTransaction {
  tx_hash: string;
  block_height: number;
  block_time: number;
  sender: string;
  recipient: string;
  amount_microunits: number;
  fee_microunits: number;
  tx_type: string;
}

export interface AddressTxsResponse {
  address: string;
  transaction_count: number;
  transactions: AddressTransaction[];
}

export async function fetchAddressTransactions(address: string, maxBlocks: number = 10000): Promise<AddressTxsResponse | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/address/${address}/txs?max_blocks=${maxBlocks}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error(`Failed to fetch txs for ${address}`, error);
    return null;
  }
}

export interface TxDetailResponse {
  tx_hash: string;
  status: string;
  transaction: Transaction;
  block_height: number | null;
}

export async function fetchTx(hash: string): Promise<TxDetailResponse | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/tx/${hash}`, {
      cache: 'no-store', // TX status changes (pending → confirmed) — never cache
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error(`Failed to fetch tx ${hash}`, error);
    return null;
  }
}

export interface ValidatorInfo {
  address: string;
  falcon_pk_hex: string;
  stake_microunits: number;
  registered_epoch: number;
  active: boolean;
  is_online: boolean;
  node_version: number | null;
  // Consensus participation stats
  blocks_proposed: number;
  blocks_signed: number;
  blocks_missed: number;
  sign_rate_pct: number;
  uptime_window: number;
  // Additional consensus fields
  unbonding_epoch?: number;
  slash_cooldown_until_epoch?: number;
  epoch_slots_assigned?: number;
  epoch_slots_produced?: number;
}

export interface ValidatorsResponse {
  active_count: number;
  validators: ValidatorInfo[];
}

export async function fetchValidators(): Promise<ValidatorsResponse | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/validators`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data: ValidatorsResponse = await res.json();
      if (data && data.validators && data.validators.length > 0) {
        await setCache('quascan:validators', data);
        return data;
      }
    }
  } catch (error) {
    console.warn("RPC validators offline, using persistent cache:", (error as any)?.message || error);
  }

  const cached = await getCache<ValidatorsResponse>('quascan:validators');
  if (cached && cached.validators && cached.validators.length > 0) {
    return cached;
  }
  return FALLBACK_VALIDATORS;
}

export interface PeersResponse {
  peer_count: number;
  peers: {
    address: string;
    node_id: string;
    height: number;
    connected_for: number;
  }[];
}

export async function fetchPeers(): Promise<PeersResponse | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/peers`, {
      next: { revalidate: 15 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error("Failed to fetch peers", error);
    return null;
  }
}

export interface MempoolTx {
  tx_hash: string;
  transaction: Transaction;
}

export interface MempoolResponse {
  transaction_count: number;
  transactions: MempoolTx[];
}

export async function fetchMempool(): Promise<MempoolResponse | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/mempool`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error("Failed to fetch mempool", error);
    return null;
  }
}

export async function fetchValidatorByAddress(address: string): Promise<ValidatorInfo | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/validators/${address}`, {
      next: { revalidate: 10 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error(`Failed to fetch validator ${address}`, error);
    return null;
  }
}

export interface HealthResponse {
  status: string;
  chain_height: number;
  mempool_size: number;
  connected_peers: number;
  uptime_seconds: number;
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${RPC_URL}/api/stats`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000), // Avoid 8.8s hangs
    });
    if (!res.ok) return null;
    const stats = await res.json();
    return {
      status: "ok",
      chain_height: stats.chain_length,
      mempool_size: stats.pending_transactions,
      connected_peers: 0,
      uptime_seconds: 0
    };
  } catch (error) {
    console.error("Failed to fetch health", error);
    return null;
  }
}
