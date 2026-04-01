import client from './client'

export const exportApi = {
  exportJoblib: (run_id: number) =>
    client.post(`/export/${run_id}/joblib`).then(r => r.data),

  exportOnnx: (run_id: number) =>
    client.post(`/export/${run_id}/onnx`).then(r => r.data),

  getModelCard: (run_id: number) =>
    client.get<{ markdown: string }>(`/export/${run_id}/model-card`).then(r => r.data),

  downloadUrl: (run_id: number, fmt: string) =>
    `/api/export/${run_id}/download/${fmt}`,
}
