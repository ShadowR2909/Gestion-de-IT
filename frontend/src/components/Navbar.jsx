import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Laptop,
  Wrench,
  Settings,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { logoutUser } from '../services/api';

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();

  let user = { nombre: 'Usuario', rol: 'Staff' };
  try {
    const stored = localStorage.getItem('user');
    if (stored) user = JSON.parse(stored);
  } catch {
    // Mantiene valores por defecto si el JSON es inválido
  }

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Si el token ya expiró en el backend, igual limpia la sesión local
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      navigate('/login', { replace: true });
    }
  };

  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/ordenes', label: 'Órdenes', icon: ClipboardList },
    { path: '/clientes', label: 'Clientes', icon: Users },
    { path: '/equipos', label: 'Equipos', icon: Laptop },
    { path: '/tecnicos', label: 'Técnicos', icon: UserCheck },
    { path: '/configuracion', label: 'Configuración', icon: Settings },
  ];

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2 font-extrabold text-xl text-blue-600">
              <Wrench className="h-6 w-6" />
              <span>Lics Soluciones</span>
            </Link>

            <div className="hidden md:flex items-center gap-1">
              {navItems.map(({ path, label, icon: Icon }) => {
                const active = location.pathname === path;
                return (
                  <Link
                    key={path}
                    to={path}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-600'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-bold text-gray-900 leading-tight">{user.nombre}</p>
              <p className="text-xs text-gray-500">{user.rol}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;