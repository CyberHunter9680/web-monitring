"use client";

import { 
  CheckCircle2, 
  CloudDownload, 
  ExternalLink, 
  FileWarning, 
  Image as ImageIcon, 
  ShieldAlert, 
  ShieldCheck, 
  Globe, 
  Network, 
  Activity, 
  FileText,
  AlertTriangle,
  Fingerprint,
  Lock,
  Mail,
  Phone,
  Link as LinkIcon,
  Copy,
  Clock
} from "lucide-react";
import { GlassCard } from "@/components/ui/glass-card";
import { RiskBadge } from "@/components/ui/risk-badge";
import { ScanResult } from "@/types";
import { api } from "@/lib/api";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function CyberIntelligenceDashboard({ result }: { result: ScanResult }) {
  const [downloading, setDownloading] = useState(false);
  const [showSkipped, setShowSkipped] = useState(false);
  const assetBaseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(
    /\/api$/,
    ""
  );

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const { downloadUrl } = await api.getReportDownloadUrl(result.id);
      window.open(`${assetBaseUrl}${downloadUrl}`, "_blank");
    } catch (err) {
      console.error("Download failed", err);
    } finally {
      setDownloading(false);
    }
  };

  const getStatusColor = (score: number) => {
    if (score >= 70) return "text-rose-400";
    if (score >= 40) return "text-amber-400";
    return "text-emerald-400";
  };

  const getVerdictExplanation = () => {
    if (result.classification === 'High Risk') {
      return "This domain exhibits critical indicators of cybercrime, fraud, or illicit activity. Immediate action or blocking is strongly recommended.";
    }
    if (result.classification === 'Suspicious') {
      return "This domain exhibits anomalous or deceptive patterns that require further manual review before interacting or transacting.";
    }
    return "This domain does not exhibit any recognizable signals of cybercrime, fraud, or network clustering. Trust signals have been verified.";
  };

  return (
    <div className={`space-y-6 transition-all duration-700 ${
      result.classification === 'High Risk' ? 'shadow-[0_0_50px_-12px_rgba(244,63,94,0.3)] ring-1 ring-rose-500/20 rounded-[28px]' : 
      result.classification === 'Safe' ? 'shadow-[0_0_50px_-12px_rgba(16,185,129,0.3)] ring-1 ring-emerald-500/20 rounded-[28px]' : ''
    }`}>
      
      {/* Quick Summary Banner & Explanation */}
      <div className={`p-6 rounded-[28px] border-2 flex flex-col md:flex-row md:items-center justify-between gap-6 ${
        result.classification === 'High Risk' ? 'bg-rose-500/10 border-rose-500/30' :
        result.classification === 'Suspicious' ? 'bg-amber-500/10 border-amber-500/30' :
        'bg-emerald-500/10 border-emerald-500/30'
      }`}>
        <div className="flex items-center gap-6">
          <div className={`p-4 rounded-full ${
            result.classification === 'High Risk' ? 'bg-rose-500/20 text-rose-500' :
            result.classification === 'Suspicious' ? 'bg-amber-500/20 text-amber-500' :
            'bg-emerald-500/20 text-emerald-500'
          }`}>
             {result.classification === 'High Risk' ? <ShieldAlert className="h-8 w-8" /> :
              result.classification === 'Suspicious' ? <FileWarning className="h-8 w-8" /> :
              <ShieldCheck className="h-8 w-8" />}
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold uppercase tracking-widest text-foreground">Final Verdict: {result.classification}</h2>
              {/* Case Tags */}
              <div className="flex gap-2">
                {result.features?.contextType && (
                  <span className="text-[9px] uppercase tracking-wider font-bold px-2 py-1 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    {result.features.contextType}
                  </span>
                )}
                {result.crimeCategories && result.crimeCategories.length > 0 && [...new Set(result.crimeCategories)].slice(0, 2).map(cat => (
                  <span key={cat} className="text-[9px] uppercase tracking-wider font-bold px-2 py-1 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    {cat.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
            <p className="mt-2 text-sm font-medium text-foreground/80 leading-relaxed max-w-2xl">
              <span className="uppercase font-bold tracking-widest text-[10px] mr-2 opacity-50">Why {result.classification}?</span>
              {getVerdictExplanation()}
            </p>
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="flex flex-wrap md:flex-col gap-2 min-w-[200px]">
          {result.classification !== 'Safe' && (
            <button className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-lg shadow-rose-500/20">
              <Lock className="w-3 h-3" /> Block Domain
            </button>
          )}
          <button 
            onClick={handleDownload}
            disabled={downloading}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50"
          >
            <CloudDownload className="w-3 h-3" /> {downloading ? 'Exporting...' : 'Export PDF'}
          </button>
          <a href={result.url} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-foreground/5 hover:bg-foreground/10 text-foreground rounded-xl text-xs font-bold uppercase tracking-wider transition-colors border border-foreground/10">
            <ExternalLink className="w-3 h-3" /> Investigate
          </a>
        </div>
      </div>

      {/* 1. Risk Analysis Panel */}
      <section className="grid gap-6 lg:grid-cols-4 p-4 lg:p-0">
        <GlassCard className="flex flex-col items-center justify-center text-center p-6 transition-transform hover:scale-[1.02]">
          <p className="text-xs uppercase tracking-[0.2em] text-foreground/70 mb-2">Risk Score</p>
          <div className={`text-5xl font-bold ${getStatusColor(result.riskScore)}`}>
            {result.riskScore}
          </div>
          <div className="mt-4 w-full h-2 bg-foreground/10 rounded-full overflow-hidden">
             <div 
               className={`h-full transition-all duration-1000 ${result.riskScore >= 70 ? 'bg-rose-500' : result.riskScore >= 40 ? 'bg-amber-500' : 'bg-emerald-500'}`}
               style={{ width: `${result.riskScore}%` }}
             />
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col items-center justify-center text-center p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-foreground/70 mb-2">Trust Score</p>
          <div className="text-5xl font-bold text-primary">
            {result.trustScore}
          </div>
          <div className="mt-4 w-full h-2 bg-foreground/10 rounded-full overflow-hidden">
             <div 
               className="h-full bg-cyan-500 transition-all duration-1000"
               style={{ width: `${result.trustScore}%` }}
             />
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col items-center justify-center text-center p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-foreground/70 mb-2">Status</p>
          <RiskBadge classification={result.classification} className="scale-125 my-2" />
          <div className="w-full mt-2">
            <p className="text-xs font-semibold px-2 py-1 rounded-md bg-foreground/5 border border-foreground/10 text-primary inline-block">
              {result.confidence || "High Confidence"}
            </p>
            {result.confidenceBreakdown && (
              <div className="mt-4 w-full text-left space-y-3 bg-foreground/5 p-4 rounded-xl border border-foreground/10">
                 <div className="font-semibold mb-2 text-foreground/80 uppercase text-[10px] tracking-widest flex items-center gap-2">
                   <Activity className="h-3 w-3" /> Confidence Breakdown
                 </div>
                  {Object.entries(result.confidenceBreakdown).map(([k, v]) => Number(v) > 0 && (
                    <div key={k} className="space-y-1 group">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-foreground/60 uppercase font-medium">{k.replace('_', ' ')}</span>
                        <span className="font-bold text-cyan-400">+{v}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-foreground/10 rounded-full overflow-hidden">
                         <div 
                           className="h-full bg-cyan-400 transition-all duration-1000 group-hover:bg-cyan-300"
                           style={{ width: `${v}%` }}
                         />
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-foreground/10">
                    <p className="text-[9px] text-foreground/50 leading-relaxed">
                      * Higher confidence indicates multi-vector corroboration across independent intelligence modules.
                    </p>
                  </div>
              </div>
            )}
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col items-center justify-center text-center p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-foreground/70 mb-2">Pages Flagged</p>
          <div className="text-5xl font-bold text-foreground">
            {result.pages?.filter(p => p.isSuspicious).length || 0}
          </div>
          <div className="text-xs text-foreground/50 mt-2 flex gap-2 justify-center">
             <span>{result.pages?.length || 0} Scanned</span>
             <span>|</span>
             <button className="text-primary hover:underline font-semibold" onClick={() => setShowSkipped(!showSkipped)}>
               {result.skippedUrls?.length || 0} Skipped
             </button>
          </div>
        </GlassCard>
      </section>

      {/* Scan Timeline */}
      <GlassCard className="p-8 overflow-x-auto">
        <p className="text-[10px] uppercase tracking-widest text-foreground/50 mb-6 font-semibold">Forensic Investigation Timeline</p>
        <div className="flex items-center min-w-[600px] justify-between relative px-4">
           {/* Connecting Line */}
           <div className="absolute left-8 right-8 top-5 h-0.5 bg-foreground/10 z-0" />
           <div className="absolute left-8 top-5 h-0.5 bg-cyan-400 z-0 transition-all duration-1000 shadow-[0_0_10px_rgba(34,211,238,0.5)]" style={{ width: 'calc(100% - 4rem)' }} />

           {[
             { label: "Target Acquired", icon: <Globe className="w-4 h-4" /> },
             { label: "Pages Crawled", icon: <Network className="w-4 h-4" /> },
             { label: "Evidence Extracted", icon: <FileText className="w-4 h-4" /> },
             { label: "Intelligence Analyzed", icon: <Activity className="w-4 h-4" /> },
             { label: "Final Verdict", icon: result.classification === 'High Risk' ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" /> }
           ].map((step, idx) => (
             <div key={idx} className="relative z-10 flex flex-col items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 shadow-lg backdrop-blur-md ${
                  idx === 4 && result.classification === 'High Risk' ? 'bg-rose-900/80 border-rose-500 text-rose-400' : 
                  idx === 4 && result.classification === 'Suspicious' ? 'bg-amber-900/80 border-amber-500 text-amber-400' :
                  'bg-cyan-950/80 border-cyan-400 text-cyan-300'
                }`}>
                   {step.icon}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-foreground/80">{step.label}</span>
             </div>
           ))}
        </div>
      </GlassCard>

      {/* Intelligence Panel */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard className={`p-4 flex flex-col justify-center border-l-4 transition-all hover:scale-[1.02] ${result.confidenceBreakdown?.complaint_match ? 'border-l-rose-500 bg-rose-500/5' : 'border-l-emerald-500'}`}>
           <p className="text-[10px] uppercase tracking-wider text-foreground/50 mb-1">Complaint Match</p>
           <p className={`font-bold text-lg ${result.confidenceBreakdown?.complaint_match ? 'text-rose-400' : 'text-emerald-400'}`}>
             {result.confidenceBreakdown?.complaint_match ? 'YES' : 'NO'}
           </p>
        </GlassCard>
        <GlassCard className={`p-4 flex flex-col justify-center border-l-4 transition-all hover:scale-[1.02] ${result.confidenceBreakdown?.cluster_match ? 'border-l-rose-500 bg-rose-500/5' : 'border-l-emerald-500'}`}>
           <p className="text-[10px] uppercase tracking-wider text-foreground/50 mb-1">Cluster Match</p>
           <p className={`font-bold text-lg ${result.confidenceBreakdown?.cluster_match ? 'text-rose-400' : 'text-emerald-400'}`}>
             {result.confidenceBreakdown?.cluster_match ? 'YES' : 'NO'}
           </p>
        </GlassCard>
        <GlassCard className={`p-4 flex flex-col justify-center border-l-4 transition-all hover:scale-[1.02] ${result.confidenceBreakdown?.payment_fraud ? 'border-l-amber-500 bg-amber-500/5' : 'border-l-emerald-500'}`}>
           <p className="text-[10px] uppercase tracking-wider text-foreground/50 mb-1">Payment Risk</p>
           <p className={`font-bold text-lg ${result.confidenceBreakdown?.payment_fraud ? 'text-amber-400' : 'text-emerald-400'}`}>
             {result.confidenceBreakdown?.payment_fraud ? 'DETECTED' : 'NOT DETECTED'}
           </p>
        </GlassCard>
        <GlassCard className="p-4 flex flex-col justify-center border-l-4 border-l-primary transition-all hover:scale-[1.02]">
           <p className="text-[10px] uppercase tracking-wider text-foreground/50 mb-1">Context Type</p>
           <p className="font-bold text-lg text-primary uppercase truncate">
             {(result as any).features?.contextType || 'Unknown'}
           </p>
        </GlassCard>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="space-y-6">
          {/* 2. Detailed Analysis Tabs */}
          <GlassCard className="p-0 overflow-hidden">
            <Tabs defaultValue="trust" className="w-full">
              <TabsList className="w-full justify-start rounded-none bg-foreground/5 border-b border-foreground/10 p-0 h-14">
                <TabsTrigger value="trust" className="h-full px-6 data-[state=active]:bg-foreground/5 rounded-none border-b-2 border-transparent data-[state=active]:border-cyan-400 gap-2">
                  <Fingerprint className="h-4 w-4" /> Trust Intelligence
                </TabsTrigger>
                <TabsTrigger value="risk" className="h-full px-6 data-[state=active]:bg-foreground/5 rounded-none border-b-2 border-transparent data-[state=active]:border-cyan-400 gap-2">
                  <ShieldAlert className="h-4 w-4" /> Risk Signals
                </TabsTrigger>
                <TabsTrigger value="behavior" className="h-full px-6 data-[state=active]:bg-foreground/5 rounded-none border-b-2 border-transparent data-[state=active]:border-cyan-400 gap-2">
                  <Activity className="h-4 w-4" /> Behavioral
                </TabsTrigger>
                <TabsTrigger value="network" className="h-full px-6 data-[state=active]:bg-foreground/5 rounded-none border-b-2 border-transparent data-[state=active]:border-cyan-400 gap-2">
                  <Network className="h-4 w-4" /> Network
                </TabsTrigger>
              </TabsList>
              
              <div className="p-6">
                <TabsContent value="trust" className="mt-0 space-y-4">
                  {result.evidence?.filter(e => e.type === 'meta' || e.type === 'ssl').map((e, idx) => (
                    <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                      <div className="p-2 rounded-xl bg-primary/10 h-fit">
                        <Lock className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground mb-1">{e.label}</h4>
                        <p className="text-sm text-foreground/70 leading-relaxed">{e.content}</p>
                      </div>
                    </div>
                  ))}
                </TabsContent>
                <TabsContent value="risk" className="mt-0 space-y-4">
                   {result.evidence?.filter(e => e.type === 'crime_evidence' || e.type === 'price_anomaly').map((e, idx) => (
                    <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-rose-400/5 border border-rose-400/10">
                      <div className="p-2 rounded-xl bg-rose-400/10 h-fit">
                        <AlertTriangle className="h-5 w-5 text-rose-400" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground mb-1">{e.label}</h4>
                        <p className="text-sm text-foreground/70 leading-relaxed whitespace-pre-wrap">{e.content}</p>
                      </div>
                    </div>
                  ))}
                  
                  {/* Category-based Risk Summary */}
                  <div className="grid gap-4 sm:grid-cols-2 mt-6">
                    <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                      <p className="text-xs uppercase tracking-wider text-foreground/50 mb-3">Signal Strength</p>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-rose-400">Strong Signals</span>
                          <span className="text-sm font-mono text-foreground">{result.strongSignalCount || 0}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-amber-400">Moderate Signals</span>
                          <span className="text-sm font-mono text-foreground">{result.moderateSignalCount || 0}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                       <p className="text-xs uppercase tracking-wider text-foreground/50 mb-3">Crime Categories</p>
                       {result.crimeCategories && result.crimeCategories.length > 0 ? (
                         <div className="flex flex-wrap gap-2">
                           {[...new Set(result.crimeCategories)].map((c, i) => (
                             <span key={i} className="text-[10px] uppercase font-bold tracking-widest bg-rose-500/10 border border-rose-500/20 text-rose-400 px-2 py-1 rounded">
                               {c.replace(/_/g, ' ')}
                             </span>
                           ))}
                         </div>
                       ) : (
                         <p className="text-xs text-foreground/40">No specific crime categories identified</p>
                       )}
                    </div>
                  </div>
                  {result.safeContextDetected && (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3 mt-4">
                      <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />
                      <div>
                        <h4 className="font-semibold text-emerald-400 mb-1 text-sm">Educational / Safe Context Detected</h4>
                        <p className="text-xs text-emerald-400/80">Risk scores were reduced due to detected safe context (e.g., news, awareness, or educational material) to prevent false positives.</p>
                      </div>
                    </div>
                  )}
                </TabsContent>
                <TabsContent value="behavior" className="mt-0 space-y-4">
                   {result.evidence?.filter(e => e.type === 'behavior').map((e, idx) => (
                    <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                      <div className="p-2 rounded-xl bg-amber-400/10 h-fit">
                        <Activity className="h-5 w-5 text-amber-400" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-foreground mb-1">{e.label}</h4>
                        <p className="text-sm text-foreground/70 leading-relaxed whitespace-pre-wrap">{e.content}</p>
                      </div>
                    </div>
                  ))}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                      <p className="text-xs uppercase tracking-wider text-foreground/50 mb-2">Redirect Chain</p>
                      {result.redirects && result.redirects.length > 0 ? (
                        <div className="space-y-1">
                          {result.redirects.map((r, i) => (
                            <p key={i} className="text-[10px] text-foreground/70 font-mono truncate">{r}</p>
                          ))}
                        </div>
                      ) : <p className="text-xs text-foreground/40">No redirects detected</p>}
                    </div>
                    <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                      <p className="text-xs uppercase tracking-wider text-foreground/50 mb-2">Suspicious Scripts</p>
                      {result.suspiciousScripts && result.suspiciousScripts.length > 0 ? (
                        <div className="space-y-1">
                          {result.suspiciousScripts.map((s, i) => (
                            <p key={i} className="text-[10px] text-rose-400 font-mono">{s}</p>
                          ))}
                        </div>
                      ) : <p className="text-xs text-foreground/40">No suspicious scripts found</p>}
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="network" className="mt-0 space-y-4">
                   <div className="grid gap-4 sm:grid-cols-2">
                      <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                         <p className="text-xs uppercase tracking-wider text-foreground/50 mb-2">Hosting Identity</p>
                         <p className="text-sm text-foreground font-mono">{result.normalizedUrl}</p>
                         <p className="text-xs text-primary mt-2 flex items-center gap-1">
                            <Globe className="h-3 w-3" /> Resolved IP: {result.ipAddress || 'Lookup failed'}
                         </p>
                      </div>
                      <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                         <p className="text-xs uppercase tracking-wider text-foreground/50 mb-2">Linked Domains</p>
                         {result.externalLinks && result.externalLinks.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                               {result.externalLinks.map((l, i) => (
                                  <span key={i} className="text-[10px] bg-foreground/5 border border-foreground/10 px-2 py-1 rounded text-foreground/70">{l}</span>
                               ))}
                            </div>
                         ) : <p className="text-xs text-foreground/40">No external links found</p>}
                      </div>
                   </div>
                </TabsContent>
              </div>
            </Tabs>
          </GlassCard>

          {/* 3. Suspicious Pages Table */}
          <GlassCard className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" /> Internal Page Intelligence
              </h3>
              <span className="text-xs text-foreground/50">{result.pages?.length || 0} pages audited</span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-separate border-spacing-y-2">
                <thead>
                  <tr className="text-foreground/50 text-xs uppercase tracking-wider">
                    <th className="px-4 py-2 font-medium">Page URL</th>
                    <th className="px-4 py-2 font-medium text-center">Status</th>
                    <th className="px-4 py-2 font-medium">Issues Detected</th>
                    <th className="px-4 py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.pages?.map((page, idx) => (
                    <tr key={idx} className="group bg-foreground/5 hover:bg-foreground/10 transition-colors">
                      <td className="px-4 py-3 rounded-l-2xl border-y border-l border-foreground/10">
                        <div className="flex flex-col">
                          <span className="text-sm text-foreground/90 font-medium max-w-[250px] truncate">{page.title || 'Untitled Page'}</span>
                          <span className="text-[10px] text-foreground/50 truncate max-w-[250px]">{page.url}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 border-y border-foreground/10 text-center">
                        <span className={`inline-flex px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tighter ${page.isSuspicious ? 'bg-rose-400/20 text-rose-400' : 'bg-emerald-400/20 text-emerald-400'}`}>
                          {page.isSuspicious ? 'Flagged' : 'Clean'}
                        </span>
                      </td>
                      <td className="px-4 py-3 border-y border-foreground/10">
                        <div className="flex flex-wrap gap-1">
                          {page.suspicionIssues.length > 0 ? page.suspicionIssues.map((issue, i) => (
                            <span key={i} className="text-[9px] bg-foreground/5 border border-foreground/10 px-1.5 py-0.5 rounded text-foreground/70">{issue}</span>
                          )) : <span className="text-[9px] text-foreground/40 italic">No issues</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 rounded-r-2xl border-y border-r border-foreground/10 text-right">
                        <a href={page.url} target="_blank" rel="noreferrer" className="p-2 inline-flex hover:bg-primary/20 rounded-xl transition-colors">
                          <ExternalLink className="h-4 w-4 text-primary" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {showSkipped && result.skippedUrls && result.skippedUrls.length > 0 && (
              <div className="mt-6 p-4 border border-foreground/10 rounded-2xl bg-foreground/5">
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-foreground/50" />
                  Skipped / Duplicate URLs
                </h4>
                <ul className="space-y-1.5 text-xs text-foreground/70 font-mono max-h-48 overflow-y-auto">
                  {result.skippedUrls.map((url, i) => (
                    <li key={i} className="truncate px-2 py-1 bg-foreground/5 rounded">{url}</li>
                  ))}
                </ul>
              </div>
            )}
          </GlassCard>
        </div>

        <div className="space-y-6">
          {/* Scan History Log */}
          <GlassCard className="p-6">
            <h3 className="text-sm uppercase tracking-widest text-foreground/70 mb-6 flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-400" /> Investigation History
            </h3>
            
            <div className="relative pl-6 border-l border-foreground/10 space-y-6">
               <div className="relative">
                 <div className="absolute -left-8 top-1 bg-cyan-500/20 text-cyan-400 p-1 rounded-full border border-cyan-500/50">
                   <ShieldCheck className="w-3 h-3" />
                 </div>
                 <p className="text-xs font-bold text-foreground">Latest Analysis Completed</p>
                 <p className="text-[10px] text-cyan-400 font-mono mt-1">{new Date().toLocaleString()}</p>
                 <p className="text-[10px] text-foreground/60 mt-1 leading-relaxed">System completed multi-modal scan. Classification set to {result.classification}.</p>
               </div>
               
               <div className="relative">
                 <div className="absolute -left-8 top-1 bg-foreground/5 text-foreground/50 p-1 rounded-full border border-foreground/10">
                   <Globe className="w-3 h-3" />
                 </div>
                 <p className="text-xs font-bold text-foreground">Target Acquired</p>
                 <p className="text-[10px] text-foreground/50 font-mono mt-1">{result.createdAt ? new Date(result.createdAt).toLocaleString() : 'Unknown'}</p>
                 <p className="text-[10px] text-foreground/60 mt-1">Initial entry into intelligence queue.</p>
               </div>
            </div>
          </GlassCard>

          {/* 4. Fraud Network Section */}
          <GlassCard className="p-6">
            <h3 className="text-sm uppercase tracking-widest text-foreground/70 mb-6 flex items-center gap-2">
              <Network className="h-4 w-4 text-rose-400" /> Identity Linkage
            </h3>
            
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-primary/10">
                    <Mail className="h-4 w-4 text-primary" />
                  </div>
                  <span className="text-xs font-semibold text-foreground uppercase tracking-wider">Associated Emails</span>
                </div>
                <div className="space-y-1">
                  {result.emails && result.emails.length > 0 ? result.emails.map((email, i) => (
                    <p key={i} className="text-xs text-foreground/70 font-mono break-all">{email}</p>
                  )) : <p className="text-xs text-foreground/40 italic">No emails harvested</p>}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-amber-400/10">
                    <Phone className="h-4 w-4 text-amber-400" />
                  </div>
                  <span className="text-xs font-semibold text-foreground uppercase tracking-wider">Contact Vectors</span>
                </div>
                <div className="space-y-1">
                  {result.phoneNumbers && result.phoneNumbers.length > 0 ? result.phoneNumbers.map((phone, i) => (
                    <p key={i} className="text-xs text-foreground/70 font-mono">{phone}</p>
                  )) : <p className="text-xs text-foreground/40 italic">No phones harvested</p>}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-foreground/5 border border-foreground/10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-xl bg-rose-400/10">
                    <LinkIcon className="h-4 w-4 text-rose-400" />
                  </div>
                  <span className="text-xs font-semibold text-foreground uppercase tracking-wider">Linked Infrastructure</span>
                </div>
                <div className="space-y-2">
                   <p className="text-[10px] text-foreground/50 uppercase">Shared IP Node</p>
                   <p className="text-xs text-rose-300 font-mono">{result.ipAddress || 'Unknown'}</p>
                   <p className="text-[10px] text-foreground/50 uppercase mt-2">External Connections</p>
                   <p className="text-xs text-foreground/70">{result.externalLinks?.length || 0} unique domains</p>
                   <p className="text-[10px] text-foreground/50 uppercase mt-2">Behavioral Threats</p>
                   <p className="text-xs text-rose-400">{result.suspiciousScripts?.length || 0} script anomalies</p>
                </div>
              </div>
            </div>
          </GlassCard>

          {/* 6. Report Section */}
          <GlassCard className="p-6 bg-primary/5 border-primary/20">
            <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" /> Forensic Export
            </h3>
            <p className="text-xs text-foreground/70 mb-6 leading-relaxed">
              Generate a legally compliant forensic report including all collected evidence, screenshots, and AI analysis.
            </p>
            <div className="grid gap-3">
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-primary/20 px-4 py-4 text-sm font-bold text-foreground transition hover:bg-primary/30 disabled:opacity-50"
              >
                <CloudDownload className={`h-5 w-5 ${downloading ? 'animate-bounce' : ''}`} />
                {downloading ? "Compiling..." : "Download Intelligence PDF"}
              </button>
            </div>
          </GlassCard>
        </div>
      </div>

      {/* 4. Evidence & Screenshot Viewer */}
      <GlassCard className="p-6">
        <h3 className="text-lg font-semibold text-foreground mb-6 flex items-center gap-2">
          <ImageIcon className="h-5 w-5 text-primary" /> Forensic Visual Evidence
        </h3>
        
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {result.screenshots && result.screenshots.length > 0 ? (
            result.screenshots.map((s, idx) => {
              const relatedEvidence = result.evidence?.find(e => e.source === s.url && e.content.length > 5);
              return (
              <div key={idx} className="group relative rounded-3xl border border-foreground/10 bg-foreground/5 overflow-hidden transition-all hover:border-cyan-400/50 flex flex-col h-full">
                <div className="relative h-64 overflow-hidden">
                  <div className="absolute inset-x-0 top-0 z-10 bg-black/80 backdrop-blur-sm px-4 py-2 text-[10px] text-cyan-300 font-mono border-b border-foreground/10 truncate group-hover:bg-cyan-900/90">
                    Source: {s.url}
                  </div>
                  <img
                    src={`${assetBaseUrl}${s.path}`}
                    alt={`Screenshot of ${s.url}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)] pointer-events-none" />
                  
                  {/* Suspicious Highlight Target Overlay */}
                  {result.classification !== 'Safe' && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                       <div className="relative w-full h-full flex items-center justify-center">
                         <div className="absolute w-[80%] h-[60%] border-2 border-rose-500/80 rounded-lg shadow-[0_0_30px_rgba(244,63,94,0.5)] animate-pulse bg-rose-500/10 backdrop-blur-[1px]">
                            <div className="absolute -top-3 left-4 bg-rose-500 text-white text-[10px] px-2 py-1 font-bold rounded uppercase tracking-widest flex items-center gap-1 shadow-lg">
                              <ShieldAlert className="w-3 h-3" /> Target Acquired
                            </div>
                         </div>
                       </div>
                    </div>
                  )}

                  <div className="absolute bottom-4 right-4 z-10">
                     <a href={`${assetBaseUrl}${s.path}`} target="_blank" rel="noreferrer" className="block p-2 bg-black/80 backdrop-blur-md rounded-xl border border-cyan-500/30 text-cyan-400 hover:text-cyan-300 transition-colors hover:scale-110 shadow-lg">
                        <ExternalLink className="h-4 w-4" />
                     </a>
                  </div>
                </div>
                {relatedEvidence && (
                  <div className="p-4 border-t border-foreground/10 bg-foreground/5 flex-grow relative group/evidence">
                    <div className="flex items-center justify-between mb-2">
                       <p className="text-[10px] uppercase text-foreground/50 flex items-center gap-1"><FileText className="h-3 w-3" /> Extracted Evidence Snippet</p>
                       <button 
                         onClick={() => navigator.clipboard.writeText(relatedEvidence.content)}
                         className="p-1.5 bg-foreground/10 hover:bg-cyan-500/20 hover:text-cyan-400 rounded-md transition-colors opacity-0 group-hover/evidence:opacity-100"
                         title="Copy Evidence to Clipboard"
                       >
                         <Copy className="h-3 w-3" />
                       </button>
                    </div>
                    <p className="text-xs font-mono text-foreground/70 line-clamp-4 bg-black/20 p-2 rounded border border-foreground/5">{relatedEvidence.content}</p>
                  </div>
                )}
              </div>
            )})
          ) : (
            <div className="col-span-full py-12 text-center border-2 border-dashed border-white/5 rounded-3xl">
               <ImageIcon className="h-12 w-12 text-slate-700 mx-auto mb-4" />
               <p className="text-foreground/50 text-sm">No visual evidence captured for this scan</p>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Floating Quick Risk Badge */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className={`flex items-center gap-3 px-4 py-3 rounded-full border shadow-[0_0_40px_rgba(0,0,0,0.5)] backdrop-blur-md cursor-help transition-transform hover:scale-105 ${
          result.classification === 'High Risk' ? 'bg-rose-950/90 border-rose-500 text-rose-400' : 
          result.classification === 'Suspicious' ? 'bg-amber-950/90 border-amber-500 text-amber-400' :
          'bg-emerald-950/90 border-emerald-500 text-emerald-400'
        }`} title={`Current Target: ${result.normalizedUrl}`}>
          {result.classification === 'High Risk' ? <ShieldAlert className="w-5 h-5" /> : 
           result.classification === 'Suspicious' ? <FileWarning className="w-5 h-5" /> :
           <ShieldCheck className="w-5 h-5" />}
          <div className="flex flex-col">
            <span className="text-[9px] uppercase font-bold tracking-widest opacity-70">Live Target Status</span>
            <span className="text-sm font-black uppercase tracking-wider">{result.classification}</span>
          </div>
        </div>
      </div>

    </div>
  );
}
