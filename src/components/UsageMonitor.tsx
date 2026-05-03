import React from "react";
import { TrendingUp, Activity, BarChart3, Clock } from "lucide-react";

interface UsageMonitorProps {
  apiKey?: {
    name: string;
    key: string;
  };
}

export function UsageMonitor({ apiKey }: UsageMonitorProps) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-rose-600/10 rounded-xl flex items-center justify-center text-rose-400">
            <Activity size={20} />
          </div>
          <div>
            <h4 className="font-bold">Real-time Usage</h4>
            <p className="text-xs text-zinc-500">Monitoring {apiKey ? apiKey.name : "Active Keys"}</p>
          </div>
        </div>
        <div className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
          <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">Live</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
          <div className="flex items-center gap-2 text-zinc-500 mb-1">
            <TrendingUp size={14} />
            <span className="text-[10px] font-bold uppercase tracking-widest">Total Calls</span>
          </div>
          <p className="text-2xl font-display font-bold">12,842</p>
        </div>
        <div className="p-4 bg-zinc-950 rounded-2xl border border-zinc-800">
          <div className="flex items-center gap-2 text-zinc-500 mb-1">
            <BarChart3 size={14} />
            <span className="text-[10px] font-bold uppercase tracking-widest">Efficiency</span>
          </div>
          <p className="text-2xl font-display font-bold text-rose-400">99.8%</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs font-bold text-zinc-500 uppercase tracking-widest px-2">
          <span>Usage Quota</span>
          <span>84.2%</span>
        </div>
        <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
          <div className="h-full bg-rose-600 rounded-full" style={{ width: "84.2%" }} />
        </div>
      </div>

      <div className="pt-4 border-t border-zinc-800">
        <div className="flex items-center gap-2 text-zinc-500 text-xs">
          <Clock size={14} />
          <span>Last call: 2 seconds ago from integration_node_01</span>
        </div>
      </div>
    </div>
  );
}
