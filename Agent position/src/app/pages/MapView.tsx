import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import { Search, Filter, MapPin, User, Clock, Phone } from "lucide-react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix for default marker icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const agents = [
  {
    id: 1,
    name: "Jean Dupont",
    status: "En Mission",
    position: [48.8566, 2.3522],
    mission: "Surveillance Zone A",
    lastUpdate: "Il y a 2 min",
    phone: "+33 6 12 34 56 78",
    color: "#10B981",
  },
  {
    id: 2,
    name: "Marie Martin",
    status: "Disponible",
    position: [48.8606, 2.3376],
    mission: "En attente",
    lastUpdate: "Il y a 5 min",
    phone: "+33 6 23 45 67 89",
    color: "#3B82F6",
  },
  {
    id: 3,
    name: "Pierre Dubois",
    status: "En Mission",
    position: [48.8534, 2.3488],
    mission: "Patrouille Secteur B",
    lastUpdate: "Il y a 1 min",
    phone: "+33 6 34 56 78 90",
    color: "#10B981",
  },
  {
    id: 4,
    name: "Sophie Bernard",
    status: "Pause",
    position: [48.8584, 2.2945],
    mission: "Pause déjeuner",
    lastUpdate: "Il y a 15 min",
    phone: "+33 6 45 67 89 01",
    color: "#F59E0B",
  },
  {
    id: 5,
    name: "Luc Petit",
    status: "En Mission",
    position: [48.8738, 2.295],
    mission: "Intervention Zone C",
    lastUpdate: "À l'instant",
    phone: "+33 6 56 78 90 12",
    color: "#10B981",
  },
];

export function MapView() {
  const [selectedAgent, setSelectedAgent] = useState<typeof agents[0] | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("Tous");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const filteredAgents = agents.filter((agent) => {
    const matchesSearch = agent.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesFilter =
      filterStatus === "Tous" || agent.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const createCustomIcon = (color: string) => {
    return L.divIcon({
      className: "custom-marker",
      html: `<div style="background-color: ${color}; width: 32px; height: 32px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
  };

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden">
      {/* Sidebar */}
      <motion.div
        initial={{ x: -300, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="w-full lg:w-96 bg-white border-r border-gray-200 flex flex-col max-h-[50vh] lg:max-h-full"
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900 mb-4">
            Carte des Agents
          </h1>

          {/* Search */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Rechercher un agent..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {/* Filters */}
          <div className="flex gap-2 overflow-x-auto pb-2">
            {["Tous", "En Mission", "Disponible", "Pause"].map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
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

        {/* Agents List */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-3">
            {filteredAgents.map((agent, index) => (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                onClick={() => setSelectedAgent(agent)}
                className={`p-4 rounded-lg border cursor-pointer transition-all hover:shadow-md ${
                  selectedAgent?.id === agent.id
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 bg-white hover:border-blue-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0"
                    style={{ backgroundColor: agent.color }}
                  >
                    {agent.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-semibold text-gray-900">
                        {agent.name}
                      </h3>
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: agent.color }}
                      />
                    </div>
                    <p className="text-sm text-gray-600 mb-2">
                      {agent.mission}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {agent.lastUpdate}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-medium"
                        style={{
                          backgroundColor: `${agent.color}20`,
                          color: agent.color,
                        }}
                      >
                        {agent.status}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Stats Footer */}
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold text-gray-900">{agents.length}</p>
              <p className="text-xs text-gray-500">Total</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600">
                {agents.filter((a) => a.status === "En Mission").length}
              </p>
              <p className="text-xs text-gray-500">En mission</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">
                {agents.filter((a) => a.status === "Disponible").length}
              </p>
              <p className="text-xs text-gray-500">Disponible</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Map Container */}
      <div className="flex-1 relative">
        {mounted ? (
          <MapContainer
            center={[48.8566, 2.3522]}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
            zoomControl={false}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {filteredAgents.map((agent) => (
              <Marker
                key={agent.id}
                position={agent.position as [number, number]}
                icon={createCustomIcon(agent.color)}
                eventHandlers={{
                  click: () => setSelectedAgent(agent),
                }}
              >
                <Popup>
                  <div className="p-2 min-w-[200px]">
                    <h3 className="font-semibold text-gray-900 mb-2">
                      {agent.name}
                    </h3>
                    <div className="space-y-1 text-sm">
                      <p className="flex items-center gap-2 text-gray-600">
                        <MapPin className="w-4 h-4" />
                        {agent.mission}
                      </p>
                      <p className="flex items-center gap-2 text-gray-600">
                        <Phone className="w-4 h-4" />
                        {agent.phone}
                      </p>
                      <p className="flex items-center gap-2 text-gray-600">
                        <Clock className="w-4 h-4" />
                        {agent.lastUpdate}
                      </p>
                    </div>
                    <div
                      className="mt-2 px-2 py-1 rounded text-xs font-medium text-center"
                      style={{
                        backgroundColor: `${agent.color}20`,
                        color: agent.color,
                      }}
                    >
                      {agent.status}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        ) : (
          <div className="h-full flex items-center justify-center bg-gray-100">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-gray-600">Chargement de la carte...</p>
            </div>
          </div>
        )}

        {/* Map Controls */}
        <div className="absolute top-4 right-4 bg-white rounded-lg shadow-lg p-2 space-y-2 z-[1000]">
          <button className="p-2 hover:bg-gray-100 rounded transition-colors">
            <Filter className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Selected Agent Panel */}
        {selectedAgent && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-4 left-4 right-4 lg:left-auto lg:right-4 lg:w-80 bg-white rounded-xl shadow-xl p-4 z-[1000]"
          >
            <div className="flex items-start gap-3 mb-4">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold text-lg"
                style={{ backgroundColor: selectedAgent.color }}
              >
                {selectedAgent.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-gray-900">
                  {selectedAgent.name}
                </h3>
                <p className="text-sm text-gray-600">{selectedAgent.mission}</p>
              </div>
              <button
                onClick={() => setSelectedAgent(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-gray-600">
                <Phone className="w-4 h-4" />
                <a
                  href={`tel:${selectedAgent.phone}`}
                  className="hover:text-blue-600"
                >
                  {selectedAgent.phone}
                </a>
              </div>
              <div className="flex items-center gap-2 text-gray-600">
                <Clock className="w-4 h-4" />
                {selectedAgent.lastUpdate}
              </div>
            </div>
            <div
              className="mt-3 px-3 py-2 rounded-lg text-sm font-medium text-center"
              style={{
                backgroundColor: `${selectedAgent.color}20`,
                color: selectedAgent.color,
              }}
            >
              {selectedAgent.status}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
