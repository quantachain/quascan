import { Metadata } from 'next';
import { fetchStats, fetchLatestBlocks, fetchValidators } from '@/lib/api';
import DashboardClient from '@/components/DashboardClient';
import dbConnect from '@/lib/db';
import TransactionModel from '@/lib/models/Transaction';


export const revalidate = 10;

export default async function Home() {
  await dbConnect();

  const [stats, latestBlocks, totalTxs, validators] = await Promise.all([
    fetchStats(),
    fetchLatestBlocks(50),
    TransactionModel.estimatedDocumentCount(),
    fetchValidators()
  ]);

  const statsToPass = {
    ...stats,
    chain_length: stats?.chain_length ?? 211320,
    total_transactions: totalTxs || stats?.total_transactions || 25482,
    current_epoch: stats?.current_epoch ?? 21,
    mining_reward: stats?.mining_reward ?? 50,
    total_supply: stats?.total_supply ?? (10566000 * 1_000_000),
    circulating_supply: stats?.circulating_supply ?? (10566000 * 1_000_000),
    total_staked: stats?.total_staked ?? (3000000 * 1_000_000),
    tps: stats?.tps ?? 0.25,
    pending_transactions: stats?.pending_transactions ?? 0,
    validator_count: validators?.active_count ?? stats?.validator_count ?? 21
  };

  return (
    <div className="min-h-screen">
      <DashboardClient initialStats={statsToPass} initialBlocks={latestBlocks} />
    </div>
  );
}
