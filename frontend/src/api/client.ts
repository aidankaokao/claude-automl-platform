import axios from 'axios'
import { toast } from 'sonner'

const client = axios.create({
  baseURL: '/api',
  timeout: 120000, // 2 minutes for training calls
  headers: {
    'Content-Type': 'application/json',
  },
})

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred'
    toast.error(message)
    return Promise.reject(error)
  }
)

export default client
