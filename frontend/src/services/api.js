import axios from 'axios';

const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://127.0.0.1:8000/api' : '/api');

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Token ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.includes('/auth/login/');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Autenticación
export const loginUser = (username, password) =>
  api.post('/auth/login/', { username, password });
export const logoutUser = () => api.post('/auth/logout/');
export const getCurrentUser = () => api.get('/auth/me/');

// Tipos de Equipo
export const getTiposEquipo = (params) => api.get('/tipos-equipo/', { params });
export const createTipoEquipo = (data) => api.post('/tipos-equipo/', data);
export const updateTipoEquipo = (id, data) => api.put(`/tipos-equipo/${id}/`, data);
export const deleteTipoEquipo = (id) => api.delete(`/tipos-equipo/${id}/`);

// Clientes
export const getClientes = (params) => api.get('/clientes/', { params });
export const getClienteDetalle = (id) => api.get(`/clientes/${id}/detalle/`);
export const createCliente = (data) => api.post('/clientes/', data);
export const updateCliente = (id, data) => api.put(`/clientes/${id}/`, data);
export const deleteCliente = (id) => api.delete(`/clientes/${id}/`);

// Técnicos
export const getTecnicos = (params) => api.get('/tecnicos/', { params });
export const createTecnico = (data) => api.post('/tecnicos/', data);
export const updateTecnico = (id, data) => api.put(`/tecnicos/${id}/`, data);
export const deleteTecnico = (id) => api.delete(`/tecnicos/${id}/`);

// Equipos
export const getEquipos = (params) => api.get('/equipos/', { params });
export const createEquipo = (data) => api.post('/equipos/', data);
export const updateEquipo = (id, data) => api.put(`/equipos/${id}/`, data);
export const deleteEquipo = (id) => api.delete(`/equipos/${id}/`);

// Órdenes de Trabajo
export const getOrdenes = (params) => api.get('/ordenes/', { params });
export const getOrden = (id) => api.get(`/ordenes/${id}/`);
export const createOrden = (data) => api.post('/ordenes/', data);
export const updateOrden = (id, data) => api.patch(`/ordenes/${id}/`, data);
export const deleteOrden = (id) => api.delete(`/ordenes/${id}/`);
export const cambiarEstadoOrden = (id, estado) =>
  api.post(`/ordenes/${id}/cambiar_estado/`, { estado });
export const registrarPago = (id, monto, tipo_pago) =>
  api.post(`/ordenes/${id}/registrar_pago/`, { monto, tipo_pago });
export const obtenerEnlaceMP = (id) =>
  api.post(`/ordenes/${id}/pagar_mp/`);
export const getEstadisticas = () => api.get('/ordenes/estadisticas/');

// Repuestos
export const getRepuestos = (params) => api.get('/repuestos/', { params });
export const createRepuesto = (data) => api.post('/repuestos/', data);
export const updateRepuesto = (id, data) => api.patch(`/repuestos/${id}/`, data);
export const deleteRepuesto = (id) => api.delete(`/repuestos/${id}/`);

export default api;