import { randomUuid } from './_uuid.js'
import { storeGet, storeSet } from './_session-store.js'

const USER_ID_KEY = '__whacka_user_id'
const AUTH_TOKEN_KEY = '__whacka_auth_token'
const AUTH_USER_KEY = '__whacka_auth_user'

function getSignedInUserId() {
  if (!storeGet(AUTH_TOKEN_KEY)) return null

  try {
    const user = JSON.parse(storeGet(AUTH_USER_KEY) || 'null')
    return typeof user?.id === 'string' && user.id ? user.id : null
  } catch {
    return null
  }
}

/** Return the stable anonymous identity for this app and browser. */
export function getAnonymousId() {
  let id = storeGet(USER_ID_KEY)
  if (!id) {
    id = randomUuid()
    storeSet(USER_ID_KEY, id)
  }
  return id
}

/** Return the signed-in account id, or this browser's anonymous id. */
export function getAppUserId() {
  return getSignedInUserId() || getAnonymousId()
}

/** Replace a claimed anonymous id after the server reports DEVICE_TAKEN. */
export function startFreshAnonymousId() {
  const id = randomUuid()
  storeSet(USER_ID_KEY, id)
  return id
}
