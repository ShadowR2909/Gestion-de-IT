from decimal import Decimal, InvalidOperation
from decouple import config
import mercadopago
from django.db.models import Sum
from django.utils import timezone
from rest_framework import viewsets, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import TipoEquipo, Cliente, Tecnico, Equipo, OrdenTrabajo, Repuesto
from .serializers import (
    TipoEquipoSerializer, ClienteSerializer, TecnicoSerializer,
    EquipoSerializer, OrdenTrabajoSerializer, RepuestoSerializer,
    ClienteDetalleSerializer, OrdenTrabajoCreateSerializer
)


class TipoEquipoViewSet(viewsets.ModelViewSet):
    queryset = TipoEquipo.objects.all()
    serializer_class = TipoEquipoSerializer


class ClienteViewSet(viewsets.ModelViewSet):
    queryset = Cliente.objects.all()
    serializer_class = ClienteSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ['nombre', 'apellido', 'dni', 'email']

    @action(detail=True, methods=['get'])
    def detalle(self, request, pk=None):
        cliente = self.get_object()
        serializer = ClienteDetalleSerializer(cliente)
        return Response(serializer.data)


class TecnicoViewSet(viewsets.ModelViewSet):
    queryset = Tecnico.objects.all()
    serializer_class = TecnicoSerializer


class EquipoViewSet(viewsets.ModelViewSet):
    queryset = Equipo.objects.all()
    serializer_class = EquipoSerializer


class OrdenTrabajoViewSet(viewsets.ModelViewSet):
    queryset = OrdenTrabajo.objects.all()

    def get_serializer_class(self):
        if self.action == 'create':
            return OrdenTrabajoCreateSerializer
        return OrdenTrabajoSerializer

    @action(detail=True, methods=['post', 'patch'])
    def cambiar_estado(self, request, pk=None):
        orden = self.get_object()
        nuevo_estado = request.data.get('estado')
        estados_validos = dict(OrdenTrabajo.ESTADO_CHOICES)

        if nuevo_estado not in estados_validos:
            return Response(
                {'error': f'Estado inválido. Opciones: {list(estados_validos.keys())}'},
                status=400,
            )

        orden.estado = nuevo_estado
        if nuevo_estado == 'ENTREGADO' and not orden.fecha_entrega:
            orden.fecha_entrega = timezone.now()
        orden.save()
        return Response(self.get_serializer(orden).data)

    @action(detail=True, methods=['post'])
    def registrar_pago(self, request, pk=None):
        orden = self.get_object()
        monto_raw = (
            request.data.get('monto')
            if request.data.get('monto') is not None
            else request.data.get('monto_pagado')
        )
        tipo_pago = request.data.get('tipo_pago') or request.data.get('metodo_pago')

        try:
            monto = Decimal(str(monto_raw))
            if monto <= 0:
                return Response({'error': 'El monto debe ser mayor a 0'}, status=400)

            orden.monto_pagado = (orden.monto_pagado or Decimal('0')) + monto

            tipos_validos = dict(OrdenTrabajo.TIPO_PAGO_CHOICES)
            if tipo_pago in tipos_validos:
                orden.tipo_pago = tipo_pago

            orden.save()
            return Response(self.get_serializer(orden).data)
        except (InvalidOperation, TypeError, ValueError):
            return Response({'error': 'Monto inválido'}, status=400)

    @action(detail=True, methods=['post'])
    def pagar_mp(self, request, pk=None):
        orden = self.get_object()
        access_token = config('MP_ACCESS_TOKEN', default='')

        if not access_token or access_token == 'TU_ACCESS_TOKEN_AQUI':
            return Response(
                {'error': 'Falta configurar MP_ACCESS_TOKEN en el archivo .env'},
                status=400,
            )

        saldo = float(orden.saldo_pendiente)
        if saldo <= 0:
            return Response(
                {'error': 'La orden tiene saldo $0; cargue costo de mano de obra o repuestos primero'},
                status=400,
            )

        sdk = mercadopago.SDK(access_token)
        preference_data = {
            "items": [
                {
                    "title": f"Orden {orden.numero_orden}",
                    "quantity": 1,
                    "unit_price": saldo,
                    "currency_id": "ARS",
                }
            ],
            "back_urls": {
                "success": "http://localhost:5173/ordenes",
                "failure": "http://localhost:5173/ordenes",
                "pending": "http://localhost:5173/ordenes",
            },
        }
        res = sdk.preference().create(preference_data)

        if res.get("status") not in (200, 201):
            return Response(
                {'error': 'Mercado Pago rechazó la preferencia', 'detalle': res.get("response")},
                status=400,
            )

        return Response({'init_point': res["response"]["init_point"]})

    @action(detail=False, methods=['get'])
    def estadisticas(self, request):
        return Response({
            'total_ordenes': OrdenTrabajo.objects.count(),
            'pendientes': OrdenTrabajo.objects.filter(estado='PENDIENTE').count(),
            'en_proceso': OrdenTrabajo.objects.filter(estado='EN_PROCESO').count(),
            'esperando_repuesto': OrdenTrabajo.objects.filter(estado='ESPERANDO_REPUESTO').count(),
            'finalizadas': OrdenTrabajo.objects.filter(estado='FINALIZADO').count(),
            'entregadas': OrdenTrabajo.objects.filter(estado='ENTREGADO').count(),
            'canceladas': OrdenTrabajo.objects.filter(estado='CANCELADO').count(),
        })


class RepuestoViewSet(viewsets.ModelViewSet):
    queryset = Repuesto.objects.all()
    serializer_class = RepuestoSerializer

    def _actualizar_costo_orden(self, orden):
        total = orden.repuestos.aggregate(total=Sum('precio_total'))['total'] or Decimal('0')
        orden.costo_repuestos = total
        orden.save()

    def perform_create(self, serializer):
        repuesto = serializer.save()
        self._actualizar_costo_orden(repuesto.orden_trabajo)

    def perform_update(self, serializer):
        repuesto = serializer.save()
        self._actualizar_costo_orden(repuesto.orden_trabajo)

    def perform_destroy(self, instance):
        orden = instance.orden_trabajo
        instance.delete()
        self._actualizar_costo_orden(orden)