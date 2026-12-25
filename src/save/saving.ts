/** The test addresses (?at=, ?routine= …) are not somebody's game: they never write, unless ?save=1 says so. */
const QUERY = new URLSearchParams(window.location.search)
export const SAVING = [...QUERY.keys()].every((k) => k === 'debug' || k === 'save') || QUERY.get('save') === '1'
