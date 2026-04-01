import client from './client'
import type { Tutorial } from '@/types/tutorial'

export const tutorialApi = {
  getTutorial: () => client.get<Tutorial>('/tutorial').then(r => r.data),
}
