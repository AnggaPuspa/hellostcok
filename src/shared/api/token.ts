const tokenKey = 'hello-stock-token'
export const sessionKey = 'hello-stock-session'
export const logoutEvent = 'hello-stock-logout'

export function getAccessToken() {
  return localStorage.getItem(tokenKey)
}

export function setAccessToken(token: string) {
  localStorage.setItem(tokenKey, token)
}

export function clearAccessToken() {
  localStorage.removeItem(tokenKey)
}