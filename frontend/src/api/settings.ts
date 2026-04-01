import client from './client'

export interface SettingsData {
  timezone: string
}

export interface SettingsUpdateData {
  timezone?: string
}

export const settingsApi = {
  get: () => client.get<SettingsData>('/settings').then((r) => r.data),
  update: (data: SettingsUpdateData) =>
    client.put<SettingsData>('/settings', data).then((r) => r.data),
}
