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
  publish: (idea: string, design: string, analysis: string, provider = "ollama", mode = "chunked", journalStyle = "vancouver") =>
    axios.post(`${BASE}/publish`, { idea, design, analysis, provider, mode, journalStyle }),
  review: (phase: string, data: any) =>
    axios.post(`${BASE}/review`, { phase, data }),
  projects: () => axios.get(`${BASE}/projects`),
  project: (id: string) => axios.get(`${BASE}/projects/${encodeURIComponent(id)}`),
  deleteProject: (id: string) => axios.delete(`${BASE}/projects/${encodeURIComponent(id)}`),
  saveManuscript: (content: string) => axios.put(`${BASE}/publish/manuscript`, { content }),
  /** Üretilmiş makalenin dergi biçimini yeniden üretmeden değiştirir */
  restyleManuscript: (journalStyle: string, fromStyle: string, content: string) =>
    axios.post(`${BASE}/publish/restyle`, { journalStyle, fromStyle, content }),
  downloadDocx: (content?: string) =>
    axios.post(`${BASE}/publish/docx`, { content }, { responseType: "blob" }),
};
