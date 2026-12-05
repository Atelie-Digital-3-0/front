import { ApiClient } from './api'

let accessToken: string | null = null

export function setApiAccessToken(token: string | null) {
  accessToken = token
}

export const api = new ApiClient(import.meta.env.VITE_API_BASE_URL || window.location.origin, () => accessToken)
