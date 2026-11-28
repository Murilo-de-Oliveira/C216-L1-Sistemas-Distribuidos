import { getJson } from "./http.js";

// no backend a rota de itens fica no router de builds: GET /builds/items
export const fetchItems = (signal) => getJson("/builds/items", signal);
