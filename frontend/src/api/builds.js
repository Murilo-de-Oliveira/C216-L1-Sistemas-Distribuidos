import { deleteJson, getJson, postJson, putJson } from "./http.js";

export const createBuild = (payload) => postJson("/builds", payload);
export const fetchBuild = (id, signal) => getJson(`/builds/${id}`, signal);
export const updateBuild = (id, payload) => putJson(`/builds/${id}`, payload);
export const deleteBuild = (id) => deleteJson(`/builds/${id}`);
