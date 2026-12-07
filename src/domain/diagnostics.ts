const lastErrors: string[] = []

function log(kind: string, location?: string) {
  lastErrors.push([new Date().toISOString(), kind, location].filter(Boolean).join(' · '))
  if (lastErrors.length > 12) lastErrors.shift()
}

export function trackAppErrors() {
  window.addEventListener('error', event => {
    if (!(event instanceof ErrorEvent)) return
    const source = event.filename.split(/[/?#]+/).reverse().find(part => /\.(?:m?js|ts|vue)$/.test(part))
    log(event.error instanceof Error ? event.error.name : 'Error', source ? `${source}:${event.lineno}` : undefined)
  })
  window.addEventListener('unhandledrejection', event => {
    log(event.reason instanceof Error ? event.reason.name : 'Promesa rechazada')
  })
}

export const diagnosticErrors = () => [...lastErrors]
