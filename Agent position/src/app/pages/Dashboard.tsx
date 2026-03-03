import { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  Users,
  MapPin,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Activity,
  Clock,
  Target,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const statsData = [
  {
    label: "Agents Actifs",
    value: "127",
    change: "+12%",
    trend: "up",
    icon: Users,
    color: "blue",
  },
  {
    label: "Missions en Cours",
    value: "34",
    change: "+8%",
    trend: "up",
    icon: Target,
    color: "green",
  },
  {
    label: "Check-ins Aujourd'hui",
    value: "892",
    change: "+23%",
    trend: "up",
    icon: CheckCircle,
    color: "purple",
  },
  {
    label: "Alertes Actives",
    value: "3",
    change: "-2",
    trend: "down",
    icon: AlertCircle,
    color: "orange",
  },
];

const activityData = [
  { time: "00:00", checkins: 12, missions: 5 },
  { time: "04:00", checkins: 8, missions: 3 },
  { time: "08:00", checkins: 45, missions: 12 },
  { time: "12:00", checkins: 67, missions: 18 },
  { time: "16:00", checkins: 54, missions: 15 },
  { time: "20:00", checkins: 32, missions: 8 },
];

const statusData = [
  { name: "En Mission", value: 45, color: "#10B981" },
  { name: "Disponible", value: 62, color: "#3B82F6" },
  { name: "Pause", value: 15, color: "#F59E0B" },
  { name: "Hors Service", value: 5, color: "#EF4444" },
];

const recentActivity = [
  {
    id: 1,
    agent: "Jean Dupont",
    action: "Check-in effectué",
    location: "Zone Nord",
    time: "Il y a 2 min",
    status: "success",
  },
  {
    id: 2,
    agent: "Marie Martin",
    action: "Mission complétée",
    location: "Secteur B",
    time: "Il y a 5 min",
    status: "success",
  },
  {
    id: 3,
    agent: "Pierre Dubois",
    action: "Alerte signalée",
    location: "Zone Est",
    time: "Il y a 8 min",
    status: "warning",
  },
  {
    id: 4,
    agent: "Sophie Bernard",
    action: "Départ en mission",
    location: "Zone Sud",
    time: "Il y a 12 min",
    status: "info",
  },
];

export function Dashboard() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
              Dashboard
            </h1>
            <p className="text-gray-500 mt-1">
              Vue d'ensemble des activités en temps réel
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Activity className="w-4 h-4 text-green-500 animate-pulse" />
            <span className="text-gray-600">Mise à jour en temps réel</span>
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
        {statsData.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.1 }}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-sm text-gray-600 mb-1">{stat.label}</p>
                  <p className="text-3xl font-bold text-gray-900 mb-2">
                    {stat.value}
                  </p>
                  <div
                    className={`flex items-center gap-1 text-sm ${
                      stat.trend === "up" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    <TrendingUp
                      className={`w-4 h-4 ${
                        stat.trend === "down" ? "rotate-180" : ""
                      }`}
                    />
                    <span>{stat.change}</span>
                    <span className="text-gray-500">vs hier</span>
                  </div>
                </div>
                <div
                  className={`p-3 rounded-lg bg-${stat.color}-50 text-${stat.color}-600`}
                >
                  <Icon className="w-6 h-6" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
        {/* Activity Chart */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Activité sur 24h
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Check-ins et missions par heure
              </p>
            </div>
            <Clock className="w-5 h-5 text-gray-400" />
          </div>
          {mounted && (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={activityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="time" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "white",
                    border: "1px solid #e5e7eb",
                    borderRadius: "8px",
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="checkins"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  name="Check-ins"
                  dot={{ fill: "#3B82F6" }}
                />
                <Line
                  type="monotone"
                  dataKey="missions"
                  stroke="#10B981"
                  strokeWidth={2}
                  name="Missions"
                  dot={{ fill: "#10B981" }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </motion.div>

        {/* Status Distribution */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-900">
              Statut des Agents
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Répartition en temps réel
            </p>
          </div>
          {mounted && (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="mt-4 space-y-2">
            {statusData.map((status, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: status.color }}
                  />
                  <span className="text-sm text-gray-600">{status.name}</span>
                </div>
                <span className="text-sm font-semibold text-gray-900">
                  {status.value}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Recent Activity */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.6 }}
        className="bg-white rounded-xl shadow-sm border border-gray-100"
      >
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">
            Activité Récente
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Dernières actions des agents
          </p>
        </div>
        <div className="divide-y divide-gray-100">
          {recentActivity.map((activity, index) => (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.7 + index * 0.1 }}
              className="p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    activity.status === "success"
                      ? "bg-green-100 text-green-600"
                      : activity.status === "warning"
                      ? "bg-orange-100 text-orange-600"
                      : "bg-blue-100 text-blue-600"
                  }`}
                >
                  {activity.status === "success" ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : activity.status === "warning" ? (
                    <AlertCircle className="w-5 h-5" />
                  ) : (
                    <MapPin className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900">
                    {activity.agent}
                  </p>
                  <p className="text-sm text-gray-600 mt-0.5">
                    {activity.action}
                  </p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {activity.location}
                    </span>
                    <span>{activity.time}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
