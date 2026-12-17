// Saját hibaosztály a várt (üzleti) hibákhoz, pl. "nincs elég készlet".
// A route-ok és a szolgáltatások ezt dobják; a server.js hibakezelője
// a megadott státuszkóddal válaszol: { error: message, ...extra }
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.extra = extra
  }
}
