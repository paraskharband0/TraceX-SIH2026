export interface EngineHealth {
  id: string;
  name: string;
  status: string;
}

export interface HealthResponse {
  status: string;
  tor_socks5_active: boolean;
  corpus_actors: number;
  saved_investigations: number;
  graph_stats: {
    total_nodes: number;
    total_edges: number;
    connected_components: number;
  };
  engines: EngineHealth[];
}

export interface PresetCase {
  id: string;
  name: string;
  description: string;
  payload: Record<string, unknown>;
}

export interface EvidenceItem {
  engine: string;
  score: number;
  detail: string;
}

export interface RankedCandidate {
  actor_id: string;
  primary_alias: string;
  category: string;
  origin_region: string;
  severity: string;
  modality_scores: {
    stylometry: number;
    infrastructure_opsec: number;
    crypto_forensics: number;
    pgp_identity: number;
    alias_correlation: number;
    temporal_circadian: number;
  };
  evidence_chain: EvidenceItem[];
  final_confidence: number;
}

export interface InvestigationRecord {
  id: string;
  title: string;
  target_type: string;
  target_value: string;
  status: string;
  attribution_score: number;
  confidence_tier: string;
  top_candidate_id: string | null;
  top_candidate_alias: string | null;
  summary: string;
  created_at: string;
  updated_at: string;
  results: {
    fusion: {
      active_engines: string[];
      top_candidate: RankedCandidate | null;
      attribution_score: number;
      confidence_tier: string;
      ranked_candidates: RankedCandidate[];
    };
    web_osint: any;
    stylometry: any;
    temporal: any;
    crypto: any;
    pgp: any;
    alias: any;
    email: any;
    extracted_emails: string[];
    graph_update: { nodes_added: number; edges_added: number };
  };
}

export interface ThreatActor {
  id: string;
  primary_alias: string;
  aliases: string[];
  category: string;
  origin_region: string;
  expected_utc_offset: number | null;
  pgp_fingerprint: string;
  emails: string[];
  crypto_wallets: string[];
  infra_iocs: Record<string, any>;
  writing_samples: string[];
  activity_hours: number[];
  notes: string;
  severity: string;
  created_at: string;
}

export interface GraphNode {
  id: string;
  label: string;
  node_type: string;
  risk_score: number;
  degree: number;
  centrality: number;
  metadata: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  weight: number;
  evidence: string;
  investigation_id: string;
}

export interface GraphData {
  stats: {
    total_nodes: number;
    total_edges: number;
    connected_components: number;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
}
