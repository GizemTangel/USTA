import axios from "axios";

const BASE = "http://localhost:3001/api";

export const api = {
  health: () => axios.get(`${BASE}/health`),
  discover: (input: string, provider = "ollama") =>
    axios.post(`${BASE}/discover`, { input, provider }),
  design: (ideaContent: string, provider = "ollama") =>
    axios.post(`${BASE}/design`, { ideaContent, provider }),
  execute: (analysisInput: string, context?: string, provider = "ollama") =>
    axios.post(`${BASE}/execute`, { analysisInput, context, provider }),
  publish: (idea: string, design: string, analysis: string, provider = "ollama") =>
    axios.post(`${BASE}/publish`, { idea, design, analysis, provider }),
};