import { useState, useEffect } from 'react';
import {
  Plus, Eye, DollarSign, FileText, MessageCircle,
  Search, Trash2, Save, Wrench, PackagePlus
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import {
  getOrdenes, getOrden, createOrden, updateOrden, cambiarEstadoOrden,
  registrarPago, obtenerEnlaceMP, getEquipos, getTecnicos,
  createRepuesto, deleteRepuesto
} from '../services/api';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';
import { generarComprobantePDF } from '../utils/generatePDF';

const Ordenes = () => {
  const [ordenes, setOrdenes] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [showDetalleModal, setShowDetalleModal] = useState(false);
  const [showPagoModal, setShowPagoModal] = useState(false);
  const [selectedOrden, setSelectedOrden] = useState(null);

  const [editOrdenData, setEditOrdenData] = useState({
    tecnico: '',
    fecha_estimada_entrega: '',
    problema_reportado: '',
    diagnostico: '',
    trabajo_realizado: '',
    observaciones: '',
    costo_mano_obra: 0,
  });

  const [nuevoRepuesto, setNuevoRepuesto] = useState({
    descripcion: '',
    cantidad: 1,
    precio_unitario: '',
  });

  const [pagoData, setPagoData] = useState({ monto: '', tipo_pago: 'EFECTIVO' });
  const [formData, setFormData] = useState({
    equipo: '',
    tecnico: '',
    problema_reportado: '',
    diagnostico: '',
    costo_mano_obra: 0,
    costo_repuestos: 0,
    fecha_estimada_entrega: '',
    estado: 'PENDIENTE',
  });

  const estadoLabels = {
    PENDIENTE: 'Pendiente',
    EN_PROCESO: 'En Proceso',
    ESPERANDO_REPUESTO: 'Esperando Repuesto',
    FINALIZADO: 'Finalizado',
    ENTREGADO: 'Entregado',
    CANCELADO: 'Cancelado',
  };

  const estadoColors = {
    PENDIENTE: 'badge-pending',
    EN_PROCESO: 'badge-process',
    ESPERANDO_REPUESTO: 'badge-pending',
    FINALIZADO: 'badge-finished',
    ENTREGADO: 'badge-delivered',
    CANCELADO: 'badge-cancelled',
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [o, e, t] = await Promise.all([getOrdenes(), getEquipos(), getTecnicos()]);
      setOrdenes(o.data.results || o.data);
      setEquipos(e.data.results || e.data);
      setTecnicos(t.data.results || t.data);
    } catch (error) {
      console.error('Error de conexión:', error);
      toast.error('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const formatApiError = (error, fallback) => {
    const data = error.response?.data;
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    if (data.error) return data.error;
    return Object.entries(data)
      .map(([campo, msgs]) => `${campo}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
      .join(' | ');
  };

  const abrirDetalle = (orden) => {
    setSelectedOrden(orden);
    setEditOrdenData({
      tecnico: orden.tecnico || '',
      fecha_estimada_entrega: orden.fecha_estimada_entrega || '',
      problema_reportado: orden.problema_reportado || '',
      diagnostico: orden.diagnostico || '',
      trabajo_realizado: orden.trabajo_realizado || '',
      observaciones: orden.observaciones || '',
      costo_mano_obra: orden.costo_mano_obra || 0,
    });
    setNuevoRepuesto({ descripcion: '', cantidad: 1, precio_unitario: '' });
    setShowDetalleModal(true);
  };

  const handleGuardarEdicionOrden = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...editOrdenData,
        tecnico: editOrdenData.tecnico || null,
        fecha_estimada_entrega: editOrdenData.fecha_estimada_entrega || null,
        costo_mano_obra: parseFloat(editOrdenData.costo_mano_obra) || 0,
      };
      const res = await updateOrden(selectedOrden.id, payload);
      setSelectedOrden(res.data);
      toast.success('Orden actualizada');
      loadData();
    } catch (error) {
      console.error('Error actualizando orden:', error);
      toast.error(formatApiError(error, 'Error al actualizar la orden'));
    }
  };

  const handleAgregarRepuesto = async (e) => {
    e.preventDefault();
    if (!nuevoRepuesto.descripcion.trim() || parseFloat(nuevoRepuesto.precio_unitario) <= 0) {
      toast.error('Complete la descripción y un precio válido');
      return;
    }
    try {
      await createRepuesto({
        orden_trabajo: selectedOrden.id,
        descripcion: nuevoRepuesto.descripcion.trim(),
        cantidad: parseInt(nuevoRepuesto.cantidad, 10) || 1,
        precio_unitario: parseFloat(nuevoRepuesto.precio_unitario),
      });
      const updated = await getOrden(selectedOrden.id);
      setSelectedOrden(updated.data);
      setNuevoRepuesto({ descripcion: '', cantidad: 1, precio_unitario: '' });
      toast.success('Repuesto agregado');
      loadData();
    } catch (error) {
      console.error('Error agregando repuesto:', error);
      toast.error(formatApiError(error, 'Error al agregar el repuesto'));
    }
  };

  const handleEliminarRepuesto = async (repuestoId) => {
    try {
      await deleteRepuesto(repuestoId);
      const updated = await getOrden(selectedOrden.id);
      setSelectedOrden(updated.data);
      toast.success('Repuesto eliminado');
      loadData();
    } catch (error) {
      console.error('Error eliminando repuesto:', error);
      toast.error(formatApiError(error, 'Error al eliminar el repuesto'));
    }
  };

  const abrirWhatsApp = (orden) => {
    const rawTel = orden.cliente_telefono || '';
    let digits = rawTel.replace(/\D/g, '');
    if (!digits) {
      toast.error('El cliente no tiene un teléfono registrado');
      return;
    }
    if (digits.startsWith('0')) digits = digits.slice(1);
    if (!digits.startsWith('54')) digits = `549${digits}`;

    const equipoTxt = orden.equipo_detalle
      ? `${orden.equipo_detalle.marca} ${orden.equipo_detalle.modelo}`
      : 'su equipo';
    const estadoTxt = estadoLabels[orden.estado] || orden.estado;
    const saldo = parseFloat(orden.saldo_pendiente || 0);
    const saldoTxt =
      saldo > 0 ? ` Saldo pendiente: $${saldo.toFixed(2)}.` : ' Sin saldo pendiente.';

    const mensaje = `Hola! Te escribimos de *Lics Soluciones* respecto a tu orden *${orden.numero_orden}* (${equipoTxt}). Estado actual: *${estadoTxt}*.${saldoTxt}`;
    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(mensaje)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleDescargarPDF = (orden) => {
    try {
      generarComprobantePDF(orden);
      toast.success('Comprobante PDF descargado');
    } catch (error) {
      console.error('Error generando PDF:', error);
      toast.error('No se pudo generar el comprobante PDF');
    }
  };

  const handlePagarMP = async (id) => {
    if (!id) {
      toast.error('Error: Orden no encontrada');
      return;
    }
    const toastId = toast.loading('Abriendo Mercado Pago...');
    try {
      const res = await obtenerEnlaceMP(id);
      toast.dismiss(toastId);

      if (res.data && res.data.init_point) {
        window.location.href = res.data.init_point;
      } else {
        toast.error('No se pudo obtener el enlace de pago');
      }
    } catch (error) {
      toast.dismiss(toastId);
      console.error('Error en Mercado Pago:', error);
      toast.error(formatApiError(error, 'Error al generar enlace de pago'));
    }
  };

  const onRegistrarCobro = async (e) => {
    e.preventDefault();
    if (!pagoData.monto || parseFloat(pagoData.monto) <= 0) {
      toast.error('Ingrese un monto válido');
      return;
    }
    try {
      const res = await registrarPago(selectedOrden.id, pagoData.monto, pagoData.tipo_pago);
      setSelectedOrden(res.data);
      toast.success('Pago registrado con éxito');
      setPagoData({ monto: '', tipo_pago: 'EFECTIVO' });
      setShowPagoModal(false);
      loadData();
    } catch (error) {
      console.error('Error al procesar el cobro:', error);
      toast.error(formatApiError(error, 'Error al procesar el cobro'));
    }
  };

  const handleCrearOrden = async (e) => {
    e.preventDefault();
    if (!formData.equipo || !formData.tecnico) {
      toast.error('Complete los campos requeridos (Equipo y Técnico)');
      return;
    }
    const payload = {
      ...formData,
      fecha_estimada_entrega: formData.fecha_estimada_entrega || null,
    };
    try {
      await createOrden(payload);
      toast.success('Orden creada con éxito');
      setFormData({
        equipo: '',
        tecnico: '',
        problema_reportado: '',
        diagnostico: '',
        costo_mano_obra: 0,
        costo_repuestos: 0,
        fecha_estimada_entrega: '',
        estado: 'PENDIENTE',
      });
      setShowModal(false);
      loadData();
    } catch (error) {
      console.error('Error al crear orden:', error);
      toast.error(formatApiError(error, 'Error al crear la orden'));
    }
  };

  const handleCambiarEstado = async (id, nuevoEstado) => {
    try {
      const res = await cambiarEstadoOrden(id, nuevoEstado);
      setSelectedOrden(res.data);
      toast.success('Estado actualizado');
      loadData();
    } catch (error) {
      console.error('Error al cambiar estado:', error);
      toast.error(formatApiError(error, 'Error al cambiar el estado'));
    }
  };

  const ordenesFiltradas = ordenes.filter((orden) => {
    const coincideEstado = filtroEstado === 'TODOS' || orden.estado === filtroEstado;
    const term = busqueda.toLowerCase().trim();
    const coincideBusqueda =
      !term ||
      orden.numero_orden?.toLowerCase().includes(term) ||
      orden.cliente_nombre?.toLowerCase().includes(term) ||
      orden.equipo_detalle?.marca?.toLowerCase().includes(term) ||
      orden.equipo_detalle?.modelo?.toLowerCase().includes(term);
    return coincideEstado && coincideBusqueda;
  });

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <Toaster />
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-extrabold text-gray-900">Gestión de Órdenes</h1>
        <button onClick={() => setShowModal(true)} className="btn btn-primary flex items-center gap-2">
          <Plus size={20} /> Nueva Orden
        </button>
      </div>

      {/* Filtros y Buscador */}
      <div className="card space-y-4">
        <div className="relative">
          <Search className="h-5 w-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por N° de orden, cliente o equipo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="input pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFiltroEstado('TODOS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              filtroEstado === 'TODOS'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Todas ({ordenes.length})
          </button>
          {Object.entries(estadoLabels).map(([key, label]) => {
            const count = ordenes.filter((o) => o.estado === key).length;
            return (
              <button
                key={key}
                onClick={() => setFiltroEstado(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filtroEstado === key
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabla de Órdenes */}
      <div className="card overflow-hidden border-none shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-4 text-xs font-bold text-gray-400 uppercase">Orden</th>
              <th className="p-4 text-xs font-bold text-gray-400 uppercase">Cliente</th>
              <th className="p-4 text-xs font-bold text-gray-400 uppercase">Equipo</th>
              <th className="p-4 text-xs font-bold text-gray-400 uppercase">Saldo</th>
              <th className="p-4 text-xs font-bold text-gray-400 uppercase">Estado</th>
              <th className="p-4 text-right text-xs font-bold text-gray-400 uppercase">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {ordenesFiltradas.map((orden) => (
              <tr key={orden.id} className="hover:bg-blue-50/50 transition-colors">
                <td className="p-4 font-bold text-blue-600">{orden.numero_orden}</td>
                <td className="p-4 text-gray-700">{orden.cliente_nombre}</td>
                <td className="p-4 text-sm text-gray-500">
                  {orden.equipo_detalle
                    ? `${orden.equipo_detalle.marca} ${orden.equipo_detalle.modelo}`
                    : 'N/A'}
                </td>
                <td className="p-4 font-semibold text-gray-800">${orden.saldo_pendiente || 0}</td>
                <td className="p-4">
                  <span className={`badge ${estadoColors[orden.estado] || 'badge-pending'}`}>
                    {estadoLabels[orden.estado] || orden.estado}
                  </span>
                </td>
                <td className="p-4 text-right flex justify-end gap-1">
                  <button
                    onClick={() => abrirDetalle(orden)}
                    title="Ver y editar orden"
                    className="p-2 text-gray-400 hover:text-blue-600"
                  >
                    <Eye size={20} />
                  </button>
                  <button
                    onClick={() => abrirWhatsApp(orden)}
                    title="Notificar por WhatsApp"
                    className="p-2 text-gray-400 hover:text-emerald-600"
                  >
                    <MessageCircle size={20} />
                  </button>
                  <button
                    onClick={() => handleDescargarPDF(orden)}
                    title="Descargar PDF"
                    className="p-2 text-gray-400 hover:text-red-500"
                  >
                    <FileText size={20} />
                  </button>
                  <button
                    onClick={() => {
                      setSelectedOrden(orden);
                      setShowPagoModal(true);
                    }}
                    title="Registrar pago"
                    className="p-2 text-gray-400 hover:text-green-600"
                  >
                    <DollarSign size={20} />
                  </button>
                </td>
              </tr>
            ))}
            {ordenesFiltradas.length === 0 && (
              <tr>
                <td colSpan="6" className="p-8 text-center text-gray-400 text-sm">
                  No se encontraron órdenes con los filtros aplicados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL CREAR ORDEN */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Nueva Orden de Trabajo" size="lg">
        <form onSubmit={handleCrearOrden} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Equipo *</label>
              <select
                required
                value={formData.equipo}
                onChange={(e) => setFormData({ ...formData, equipo: e.target.value })}
                className="input"
              >
                <option value="">Seleccionar equipo...</option>
                {equipos.map((equipo) => (
                  <option key={equipo.id} value={equipo.id}>
                    {equipo.marca} {equipo.modelo} - {equipo.cliente_nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Técnico *</label>
              <select
                required
                value={formData.tecnico}
                onChange={(e) => setFormData({ ...formData, tecnico: e.target.value })}
                className="input"
              >
                <option value="">Seleccionar técnico...</option>
                {tecnicos.map((tecnico) => (
                  <option key={tecnico.id} value={tecnico.id}>
                    {tecnico.apellido}, {tecnico.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Problema Reportado *</label>
            <textarea
              required
              value={formData.problema_reportado}
              onChange={(e) => setFormData({ ...formData, problema_reportado: e.target.value })}
              className="input"
              rows="3"
              placeholder="Descripción del problema..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Diagnóstico Inicial (Opcional)</label>
            <textarea
              value={formData.diagnostico}
              onChange={(e) => setFormData({ ...formData, diagnostico: e.target.value })}
              className="input"
              rows="2"
              placeholder="Observaciones técnicas iniciales..."
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Costo Mano de Obra</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.costo_mano_obra}
                onChange={(e) =>
                  setFormData({ ...formData, costo_mano_obra: parseFloat(e.target.value) || 0 })
                }
                className="input"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Costo Repuestos</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.costo_repuestos}
                onChange={(e) =>
                  setFormData({ ...formData, costo_repuestos: parseFloat(e.target.value) || 0 })
                }
                className="input"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Entrega Estimada</label>
              <input
                type="date"
                value={formData.fecha_estimada_entrega}
                onChange={(e) =>
                  setFormData({ ...formData, fecha_estimada_entrega: e.target.value })
                }
                className="input"
              />
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Crear Orden
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL DETALLE Y EDICIÓN DE ORDEN */}
      <Modal
        isOpen={showDetalleModal}
        onClose={() => setShowDetalleModal(false)}
        title={`Gestión de Orden ${selectedOrden?.numero_orden || ''}`}
        size="xl"
      >
        {selectedOrden && (
          <div className="space-y-6">
            {/* Cabecera Cliente / Equipo / WhatsApp */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gray-50 p-4 rounded-xl">
              <div>
                <p className="text-xs text-gray-500 uppercase font-bold">Cliente y Equipo</p>
                <p className="text-lg font-bold text-gray-900">{selectedOrden.cliente_nombre}</p>
                <p className="text-sm text-gray-600">
                  {selectedOrden.equipo_detalle
                    ? `${selectedOrden.equipo_detalle.tipo_equipo_nombre} - ${selectedOrden.equipo_detalle.marca} ${selectedOrden.equipo_detalle.modelo}`
                    : 'Sin equipo detallado'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`badge ${estadoColors[selectedOrden.estado] || 'badge-pending'}`}>
                  {estadoLabels[selectedOrden.estado] || selectedOrden.estado}
                </span>
                <button
                  type="button"
                  onClick={() => abrirWhatsApp(selectedOrden)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors"
                >
                  <MessageCircle size={18} />
                  Enviar WhatsApp
                </button>
              </div>
            </div>

            {/* Resumen Económico */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-xs text-gray-400 uppercase font-bold">Mano de Obra</p>
                <p className="text-base font-bold text-gray-900">${selectedOrden.costo_mano_obra || 0}</p>
              </div>
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-xs text-gray-400 uppercase font-bold">Repuestos</p>
                <p className="text-base font-bold text-gray-900">${selectedOrden.costo_repuestos || 0}</p>
              </div>
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-xs text-gray-400 uppercase font-bold">Costo Total</p>
                <p className="text-base font-bold text-blue-600">${selectedOrden.costo_total || 0}</p>
              </div>
              <div className="p-3 rounded-xl border border-gray-100 bg-white">
                <p className="text-xs text-gray-400 uppercase font-bold">Pagado ({selectedOrden.tipo_pago})</p>
                <p className="text-base font-bold text-emerald-600">${selectedOrden.monto_pagado || 0}</p>
              </div>
              <div className="p-3 rounded-xl border border-red-100 bg-red-50/50">
                <p className="text-xs text-red-500 uppercase font-bold">Saldo Pendiente</p>
                <p className="text-base font-bold text-red-600">${selectedOrden.saldo_pendiente || 0}</p>
              </div>
            </div>

            {/* Cambiar estado */}
            <div className="border-t pt-4">
              <p className="text-xs text-gray-500 uppercase font-bold mb-2">Cambiar Estado</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(estadoLabels).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCambiarEstado(selectedOrden.id, key)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      selectedOrden.estado === key
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Formulario de Edición Técnica y Mano de Obra */}
            <form onSubmit={handleGuardarEdicionOrden} className="border-t pt-4 space-y-4">
              <div className="flex items-center gap-2 text-gray-800 font-bold text-sm uppercase">
                <Wrench size={16} className="text-blue-600" />
                <span>Informe Técnico y Mano de Obra</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Técnico Asignado</label>
                  <select
                    value={editOrdenData.tecnico}
                    onChange={(e) => setEditOrdenData({ ...editOrdenData, tecnico: e.target.value })}
                    className="input"
                  >
                    <option value="">Sin asignar</option>
                    {tecnicos.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.apellido}, {t.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Entrega Estimada</label>
                  <input
                    type="date"
                    value={editOrdenData.fecha_estimada_entrega}
                    onChange={(e) =>
                      setEditOrdenData({ ...editOrdenData, fecha_estimada_entrega: e.target.value })
                    }
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Costo Mano de Obra ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editOrdenData.costo_mano_obra}
                    onChange={(e) =>
                      setEditOrdenData({ ...editOrdenData, costo_mano_obra: e.target.value })
                    }
                    className="input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Diagnóstico Técnico</label>
                  <textarea
                    rows="2"
                    value={editOrdenData.diagnostico}
                    onChange={(e) => setEditOrdenData({ ...editOrdenData, diagnostico: e.target.value })}
                    className="input"
                    placeholder="Falla detectada tras revisión..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Trabajo Realizado</label>
                  <textarea
                    rows="2"
                    value={editOrdenData.trabajo_realizado}
                    onChange={(e) =>
                      setEditOrdenData({ ...editOrdenData, trabajo_realizado: e.target.value })
                    }
                    className="input"
                    placeholder="Tareas y reparaciones efectuadas..."
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" className="btn btn-primary flex items-center gap-2">
                  <Save size={16} />
                  Guardar Cambios Técnicos
                </button>
              </div>
            </form>

            {/* Gestión Detallada de Repuestos */}
            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center gap-2 text-gray-800 font-bold text-sm uppercase">
                <PackagePlus size={16} className="text-blue-600" />
                <span>Repuestos e Insumos Utilizados</span>
              </div>

              <form onSubmit={handleAgregarRepuesto} className="grid grid-cols-1 md:grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Descripción del repuesto (ej: SSD 480GB Kingston)"
                  value={nuevoRepuesto.descripcion}
                  onChange={(e) =>
                    setNuevoRepuesto({ ...nuevoRepuesto, descripcion: e.target.value })
                  }
                  className="input md:col-span-6"
                  required
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Cant."
                  value={nuevoRepuesto.cantidad}
                  onChange={(e) =>
                    setNuevoRepuesto({ ...nuevoRepuesto, cantidad: e.target.value })
                  }
                  className="input md:col-span-2"
                  required
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="Precio Unit. $"
                  value={nuevoRepuesto.precio_unitario}
                  onChange={(e) =>
                    setNuevoRepuesto({ ...nuevoRepuesto, precio_unitario: e.target.value })
                  }
                  className="input md:col-span-2"
                  required
                />
                <button type="submit" className="btn btn-primary md:col-span-2 flex items-center justify-center gap-1">
                  <Plus size={16} /> Agregar
                </button>
              </form>

              {selectedOrden.repuestos && selectedOrden.repuestos.length > 0 ? (
                <div className="overflow-hidden border border-gray-100 rounded-xl">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                      <tr>
                        <th className="p-3">Descripción</th>
                        <th className="p-3">Cant.</th>
                        <th className="p-3">Precio Unit.</th>
                        <th className="p-3">Subtotal</th>
                        <th className="p-3 text-right">Quitar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {selectedOrden.repuestos.map((rep) => (
                        <tr key={rep.id}>
                          <td className="p-3 font-medium text-gray-800">{rep.descripcion}</td>
                          <td className="p-3 text-gray-600">{rep.cantidad}</td>
                          <td className="p-3 text-gray-600">${rep.precio_unitario}</td>
                          <td className="p-3 font-semibold text-gray-900">${rep.precio_total}</td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleEliminarRepuesto(rep.id)}
                              className="text-red-500 hover:text-red-700 p-1"
                              title="Eliminar repuesto"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic">
                  Aún no hay repuestos cargados en esta orden.
                </p>
              )}
            </div>

            <div className="pt-2 flex justify-end border-t">
              <button
                type="button"
                onClick={() => setShowDetalleModal(false)}
                className="btn btn-secondary"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL REGISTRAR PAGO */}
      <Modal isOpen={showPagoModal} onClose={() => setShowPagoModal(false)} title="Registrar Pago">
        <form onSubmit={onRegistrarCobro} className="space-y-4">
          <div className="bg-red-50 p-3 rounded-xl text-red-700 text-sm font-bold flex justify-between">
            <span>Saldo Pendiente:</span>
            <span>${selectedOrden?.saldo_pendiente || 0}</span>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Monto a Cobrar *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="input"
              placeholder="0.00"
              value={pagoData.monto}
              required
              onChange={(e) => setPagoData({ ...pagoData, monto: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Pago</label>
            <select
              value={pagoData.tipo_pago}
              onChange={(e) => setPagoData({ ...pagoData, tipo_pago: e.target.value })}
              className="input"
            >
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
              <option value="TARJETA">Tarjeta</option>
            </select>
          </div>
          <button
            type="submit"
            className="btn btn-primary w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 shadow-lg shadow-emerald-100 transition-all"
          >
            Confirmar Pago Manual
          </button>

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-gray-100"></span>
            </div>
            <div className="relative flex justify-center text-[10px] font-bold text-gray-400 uppercase">
              <span className="bg-white px-2">O cobrar digitalmente</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!selectedOrden?.id) {
                toast.error('Error: Orden no encontrada');
                return;
              }
              handlePagarMP(selectedOrden.id);
            }}
            className="w-full bg-[#009EE3] text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-transform active:scale-95 hover:bg-[#0088CC]"
          >
            <img
              src="https://http2.mlstatic.com/static/org-img/mkt/msite-v2/mercadopago-logo.png"
              className="h-4"
              alt="MP"
            />
            Mercado Pago
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default Ordenes;