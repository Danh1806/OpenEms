export function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function createRpcFrame(method, params = {}, id = generateId()) {
  return {
    jsonrpc: '2.0',
    id,
    method,
    params,
  };
}

export function createEdgeRpcFrame(edgeId, innerMethod, innerParams = {}) {
  return createRpcFrame('edgeRpc', {
    edgeId,
    payload: createRpcFrame(innerMethod, innerParams),
  });
}