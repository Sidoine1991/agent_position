import { useState } from "react";
import { motion } from "motion/react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Shield,
  Clock,
  TrendingUp,
  Search,
  Plus,
  Edit,
  Trash2,
  MoreVertical,
} from "lucide-react";

const agents = [
  {
    id: 1,
    name: "Jean Dupont",
    email: "jean.dupont@ccrb.fr",
    phone: "+33 6 12 34 56 78",
    role: "Agent Senior",
    status: "Actif",
    zone: "Zone Nord",
    missions: 127,
    checkIns: 892,
    rating: 4.8,
    joinDate: "2024-01-15",
    avatar: "JD",
    color: "#3B82F6",
  },
  {
    id: 2,
    name: "Marie Martin",
    email: "marie.martin@ccrb.fr",
    phone: "+33 6 23 45 67 89",
    role: "Agent",
    status: "Actif",
    zone: "Secteur B",
    missions: 94,
    checkIns: 654,
    rating: 4.6,
    joinDate: "2024-03-20",
    avatar: "MM",
    color: "#10B981",
  },
  {
    id: 3,
    name: "Pierre Dubois",
    email: "pierre.dubois@ccrb.fr",
    phone: "+33 6 34 56 78 90",
    role: "Agent Senior",
    status: "Actif",
    zone: "Zone Est",
    missions: 156,
    checkIns: 1023,
    rating: 4.9,
    joinDate: "2023-11-10",
    avatar: "PD",
    color: "#F59E0B",
  },
  {
    id: 4,
    name: "Sophie Bernard",
    email: "sophie.bernard@ccrb.fr",
    phone: "+33 6 45 67 89 01",
    role: "Agent",
    status: "En pause",
    zone: "Zone Sud",
    missions: 78,
    checkIns: 512,
    rating: 4.5,
    joinDate: "2024-06-05",
    avatar: "SB",
    color: "#8B5CF6",
  },
  {
    id: 5,
    name: "Luc Petit",
    email: "luc.petit@ccrb.fr",
    phone: "+33 6 56 78 90 12",
    role: "Superviseur",
    status: "Actif",
    zone: "Zone Ouest",
    missions: 203,
    checkIns: 1456,
    rating: 4.9,
    joinDate: "2023-08-01",
    avatar: "LP",
    color: "#EF4444",
  },
  {
    id: 6,
    name: "Emma Rousseau",
    email: "emma.rousseau@ccrb.fr",
    phone: "+33 6 67 89 01 23",
    role: "Agent",
    status: "Actif",
    zone: "Zone Nord",
    missions: 65,
    checkIns: 423,
    rating: 4.7,
    joinDate: "2024-08-12",
    avatar: "ER",
    color: "#EC4899",
  },
];

export function Agents() {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("Tous");
  const [selectedAgent, setSelectedAgent] = useState<typeof agents[0] | null>(
    null
  );

  const filteredAgents = agents.filter((agent) => {
    const matchesSearch =
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.zone.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter =
      filterStatus === "Tous" || agent.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const stats = {
    total: agents.length,
    active: agents.filter((a) => a.status === "Actif").length,
    onBreak: agents.filter((a) => a.status === "En pause").length,
    avgRating:
      agents.reduce((sum, a) => sum + a.rating, 0) / agents.length,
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
              Gestion des Agents
            </h1>
            <p className="text-gray-500 mt-1">
              Profils et performance des agents
            </p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" />
            <span>Nouvel Agent</span>
          </button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Agents</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {stats.total}
              </p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg">
              <User className="w-6 h-6 text-blue-600" />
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
              <p className="text-sm text-gray-600">Agents Actifs</p>
              <p className="text-3xl font-bold text-green-600 mt-1">
                {stats.active}
              </p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <Shield className="w-6 h-6 text-green-600" />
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
              <p className="text-sm text-gray-600">En Pause</p>
              <p className="text-3xl font-bold text-orange-600 mt-1">
                {stats.onBreak}
              </p>
            </div>
            <div className="p-3 bg-orange-50 rounded-lg">
              <Clock className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Note Moyenne</p>
              <p className="text-3xl font-bold text-purple-600 mt-1">
                {stats.avgRating.toFixed(1)}
              </p>
            </div>
            <div className="p-3 bg-purple-50 rounded-lg">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Filters and Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.5 }}
        className="bg-white p-4 rounded-xl shadow-sm border border-gray-100"
      >
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Rechercher par nom, email ou zone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {["Tous", "Actif", "En pause"].map((status) => (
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

      {/* Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-6">
        {filteredAgents.map((agent, index) => (
          <motion.div
            key={agent.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
            whileHover={{ y: -4 }}
            className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all cursor-pointer"
            onClick={() => setSelectedAgent(agent)}
          >
            {/* Header */}
            <div
              className="h-24 relative"
              style={{
                background: `linear-gradient(135deg, ${agent.color} 0%, ${agent.color}dd 100%)`,
              }}
            >
              <div className="absolute -bottom-10 left-6">
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center text-white font-bold text-2xl border-4 border-white shadow-lg"
                  style={{ backgroundColor: agent.color }}
                >
                  {agent.avatar}
                </div>
              </div>
              <button className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors">
                <MoreVertical className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Content */}
            <div className="pt-12 p-6">
              <div className="mb-4">
                <h3 className="text-lg font-bold text-gray-900 mb-1">
                  {agent.name}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">{agent.role}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      agent.status === "Actif"
                        ? "bg-green-100 text-green-600"
                        : "bg-orange-100 text-orange-600"
                    }`}
                  >
                    {agent.status}
                  </span>
                </div>
              </div>

              <div className="space-y-2 mb-4 text-sm text-gray-600">
                <p className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  <span className="truncate">{agent.email}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  {agent.phone}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {agent.zone}
                </p>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-gray-100">
                <div className="text-center">
                  <p className="text-xl font-bold text-gray-900">
                    {agent.missions}
                  </p>
                  <p className="text-xs text-gray-500">Missions</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-gray-900">
                    {agent.checkIns}
                  </p>
                  <p className="text-xs text-gray-500">Check-ins</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-gray-900">
                    {agent.rating}
                  </p>
                  <p className="text-xs text-gray-500">Note</p>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Agent Details Modal */}
      {selectedAgent && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSelectedAgent(null)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div
              className="h-32 relative"
              style={{
                background: `linear-gradient(135deg, ${selectedAgent.color} 0%, ${selectedAgent.color}dd 100%)`,
              }}
            >
              <button
                onClick={() => setSelectedAgent(null)}
                className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
              >
                <span className="text-white text-xl">×</span>
              </button>
              <div className="absolute -bottom-12 left-8">
                <div
                  className="w-24 h-24 rounded-full flex items-center justify-center text-white font-bold text-3xl border-4 border-white shadow-lg"
                  style={{ backgroundColor: selectedAgent.color }}
                >
                  {selectedAgent.avatar}
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="pt-16 p-8">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    {selectedAgent.name}
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-gray-600">{selectedAgent.role}</span>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        selectedAgent.status === "Actif"
                          ? "bg-green-100 text-green-600"
                          : "bg-orange-100 text-orange-600"
                      }`}
                    >
                      {selectedAgent.status}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button className="p-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 mb-6">
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Email</p>
                    <p className="text-gray-900">{selectedAgent.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Téléphone</p>
                    <p className="text-gray-900">{selectedAgent.phone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 mb-1">Zone assignée</p>
                    <p className="text-gray-900">{selectedAgent.zone}</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-gray-500 mb-1">
                      Date d'embauche
                    </p>
                    <p className="text-gray-900">
                      {new Date(selectedAgent.joinDate).toLocaleDateString(
                        "fr-FR",
                        { dateStyle: "long" }
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 mb-1">
                      Évaluation globale
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-bold text-gray-900">
                        {selectedAgent.rating}
                      </span>
                      <span className="text-gray-500">/ 5.0</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Performance Stats */}
              <div className="grid grid-cols-3 gap-4 p-6 bg-gray-50 rounded-xl">
                <div className="text-center">
                  <p className="text-3xl font-bold text-gray-900">
                    {selectedAgent.missions}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    Missions complétées
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-gray-900">
                    {selectedAgent.checkIns}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">Check-ins total</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-gray-900">
                    {Math.round((selectedAgent.checkIns / selectedAgent.missions) * 10) / 10}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    Moyenne check-ins
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
