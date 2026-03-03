import { useState } from "react";
import { motion } from "motion/react";
import {
  CheckCircle,
  Clock,
  MapPin,
  User,
  Calendar,
  Filter,
  Download,
  RefreshCw,
  Search,
  ChevronDown,
} from "lucide-react";

const checkInsData = [
  {
    id: 1,
    agent: "Jean Dupont",
    location: "Zone Nord - Point A",
    coordinates: "48.8566° N, 2.3522° E",
    time: "08:15",
    date: "2026-03-01",
    status: "Synchronisé",
    type: "Début de service",
    notes: "Début de tournée matinale",
  },
  {
    id: 2,
    agent: "Marie Martin",
    location: "Secteur B - Bureau Central",
    coordinates: "48.8606° N, 2.3376° E",
    time: "08:30",
    date: "2026-03-01",
    status: "Synchronisé",
    type: "Check-in régulier",
    notes: "Arrivée au bureau",
  },
  {
    id: 3,
    agent: "Pierre Dubois",
    location: "Zone Est - Patrouille",
    coordinates: "48.8534° N, 2.3488° E",
    time: "09:00",
    date: "2026-03-01",
    status: "En attente",
    type: "Check-in régulier",
    notes: "Patrouille en cours",
  },
  {
    id: 4,
    agent: "Sophie Bernard",
    location: "Zone Sud - Point C",
    coordinates: "48.8584° N, 2.2945° E",
    time: "09:15",
    date: "2026-03-01",
    status: "Synchronisé",
    type: "Check-in régulier",
    notes: "",
  },
  {
    id: 5,
    agent: "Luc Petit",
    location: "Zone Ouest - Intervention",
    coordinates: "48.8738° N, 2.2950° E",
    time: "09:45",
    date: "2026-03-01",
    status: "Synchronisé",
    type: "Check-in urgence",
    notes: "Intervention en cours",
  },
  {
    id: 6,
    agent: "Emma Rousseau",
    location: "Zone Nord - Point B",
    coordinates: "48.8620° N, 2.3510° E",
    time: "10:00",
    date: "2026-03-01",
    status: "Synchronisé",
    type: "Check-in régulier",
    notes: "Contrôle de routine",
  },
  {
    id: 7,
    agent: "Thomas Laurent",
    location: "Secteur A - Poste 3",
    coordinates: "48.8550° N, 2.3400° E",
    time: "10:30",
    date: "2026-03-01",
    status: "En attente",
    type: "Fin de service",
    notes: "Fin de vacation",
  },
];

export function CheckIns() {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("Tous");
  const [selectedCheckIn, setSelectedCheckIn] = useState<
    typeof checkInsData[0] | null
  >(null);

  const filteredCheckIns = checkInsData.filter((checkIn) => {
    const matchesSearch =
      checkIn.agent.toLowerCase().includes(searchQuery.toLowerCase()) ||
      checkIn.location.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      filterStatus === "Tous" || checkIn.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const stats = {
    total: checkInsData.length,
    synchronized: checkInsData.filter((c) => c.status === "Synchronisé").length,
    pending: checkInsData.filter((c) => c.status === "En attente").length,
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
              Gestion des Check-ins
            </h1>
            <p className="text-gray-500 mt-1">
              Suivi des présences et synchronisation
            </p>
          </div>
          <div className="flex gap-3">
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Exporter</span>
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline">Synchroniser</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Check-ins</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {stats.total}
              </p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg">
              <CheckCircle className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Synchronisés</p>
              <p className="text-3xl font-bold text-green-600 mt-1">
                {stats.synchronized}
              </p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <RefreshCw className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">En attente</p>
              <p className="text-3xl font-bold text-orange-600 mt-1">
                {stats.pending}
              </p>
            </div>
            <div className="p-3 bg-orange-50 rounded-lg">
              <Clock className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Filters and Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.4 }}
        className="bg-white p-4 rounded-xl shadow-sm border border-gray-100"
      >
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Rechercher par agent ou localisation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {/* Filters */}
          <div className="flex gap-2 overflow-x-auto">
            {["Tous", "Synchronisé", "En attente"].map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  filterStatus === status
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Check-ins List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.5 }}
        className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden"
      >
        {/* Table Header */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-4 p-4 bg-gray-50 border-b border-gray-200 font-medium text-sm text-gray-600">
          <div className="col-span-2">Agent</div>
          <div className="col-span-3">Localisation</div>
          <div className="col-span-2">Date & Heure</div>
          <div className="col-span-2">Type</div>
          <div className="col-span-2">Statut</div>
          <div className="col-span-1">Actions</div>
        </div>

        {/* Table Body */}
        <div className="divide-y divide-gray-100">
          {filteredCheckIns.map((checkIn, index) => (
            <motion.div
              key={checkIn.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="p-4 hover:bg-gray-50 transition-colors"
            >
              {/* Desktop View */}
              <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-center">
                <div className="col-span-2 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold">
                    {checkIn.agent
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <span className="font-medium text-gray-900">
                    {checkIn.agent}
                  </span>
                </div>

                <div className="col-span-3">
                  <p className="text-gray-900">{checkIn.location}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {checkIn.coordinates}
                  </p>
                </div>

                <div className="col-span-2">
                  <p className="text-gray-900">{checkIn.time}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {new Date(checkIn.date).toLocaleDateString("fr-FR")}
                  </p>
                </div>

                <div className="col-span-2">
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600">
                    {checkIn.type}
                  </span>
                </div>

                <div className="col-span-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      checkIn.status === "Synchronisé"
                        ? "bg-green-50 text-green-600"
                        : "bg-orange-50 text-orange-600"
                    }`}
                  >
                    {checkIn.status}
                  </span>
                </div>

                <div className="col-span-1">
                  <button
                    onClick={() => setSelectedCheckIn(checkIn)}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </button>
                </div>
              </div>

              {/* Mobile View */}
              <div className="lg:hidden space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold">
                      {checkIn.agent
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {checkIn.agent}
                      </p>
                      <p className="text-sm text-gray-500">{checkIn.time}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      checkIn.status === "Synchronisé"
                        ? "bg-green-50 text-green-600"
                        : "bg-orange-50 text-orange-600"
                    }`}
                  >
                    {checkIn.status}
                  </span>
                </div>

                <div className="space-y-1 text-sm">
                  <p className="flex items-center gap-2 text-gray-600">
                    <MapPin className="w-4 h-4" />
                    {checkIn.location}
                  </p>
                  <p className="flex items-center gap-2 text-gray-600">
                    <Calendar className="w-4 h-4" />
                    {checkIn.type}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Check-in Details Modal */}
      {selectedCheckIn && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSelectedCheckIn(null)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl p-6 max-w-lg w-full shadow-2xl"
          >
            <div className="flex items-start justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900">
                Détails du Check-in
              </h2>
              <button
                onClick={() => setSelectedCheckIn(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-semibold text-lg">
                  {selectedCheckIn.agent
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {selectedCheckIn.agent}
                  </h3>
                  <p className="text-sm text-gray-500">Agent de terrain</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="font-medium text-gray-900">Localisation</p>
                    <p className="text-sm text-gray-600">
                      {selectedCheckIn.location}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {selectedCheckIn.coordinates}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="font-medium text-gray-900">Date et Heure</p>
                    <p className="text-sm text-gray-600">
                      {new Date(selectedCheckIn.date).toLocaleDateString(
                        "fr-FR",
                        { dateStyle: "full" }
                      )}{" "}
                      à {selectedCheckIn.time}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="font-medium text-gray-900">Type</p>
                    <p className="text-sm text-gray-600">
                      {selectedCheckIn.type}
                    </p>
                  </div>
                </div>

                {selectedCheckIn.notes && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm font-medium text-gray-900 mb-1">
                      Notes
                    </p>
                    <p className="text-sm text-gray-600">
                      {selectedCheckIn.notes}
                    </p>
                  </div>
                )}

                <div className="pt-3">
                  <span
                    className={`inline-block px-4 py-2 rounded-lg text-sm font-medium ${
                      selectedCheckIn.status === "Synchronisé"
                        ? "bg-green-50 text-green-600"
                        : "bg-orange-50 text-orange-600"
                    }`}
                  >
                    {selectedCheckIn.status}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
