import { useState } from "react";
import { motion } from "motion/react";
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  User,
  Plus,
  ChevronLeft,
  ChevronRight,
  Filter,
  Users,
} from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths } from "date-fns";
import { fr } from "date-fns/locale";

const missions = [
  {
    id: 1,
    title: "Surveillance Zone A",
    agent: "Jean Dupont",
    date: new Date(2026, 2, 1),
    startTime: "08:00",
    endTime: "12:00",
    location: "Zone Nord",
    status: "En cours",
    priority: "Haute",
    color: "#10B981",
  },
  {
    id: 2,
    title: "Patrouille Secteur B",
    agent: "Marie Martin",
    date: new Date(2026, 2, 1),
    startTime: "14:00",
    endTime: "18:00",
    location: "Secteur B",
    status: "Planifiée",
    priority: "Moyenne",
    color: "#3B82F6",
  },
  {
    id: 3,
    title: "Intervention Zone C",
    agent: "Pierre Dubois",
    date: new Date(2026, 2, 2),
    startTime: "09:00",
    endTime: "11:00",
    location: "Zone Est",
    status: "Planifiée",
    priority: "Haute",
    color: "#EF4444",
  },
  {
    id: 4,
    title: "Contrôle de routine",
    agent: "Sophie Bernard",
    date: new Date(2026, 2, 3),
    startTime: "10:00",
    endTime: "16:00",
    location: "Zone Sud",
    status: "Planifiée",
    priority: "Basse",
    color: "#8B5CF6",
  },
  {
    id: 5,
    title: "Formation équipe",
    agent: "Luc Petit",
    date: new Date(2026, 2, 5),
    startTime: "09:00",
    endTime: "17:00",
    location: "Bureau Central",
    status: "Planifiée",
    priority: "Moyenne",
    color: "#F59E0B",
  },
];

const teams = [
  { id: 1, name: "Équipe Alpha", members: 8, color: "#3B82F6" },
  { id: 2, name: "Équipe Beta", members: 6, color: "#10B981" },
  { id: 3, name: "Équipe Gamma", members: 7, color: "#F59E0B" },
];

export function Planning() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [showNewMissionModal, setShowNewMissionModal] = useState(false);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const getMissionsForDate = (date: Date) => {
    return missions.filter((mission) => isSameDay(mission.date, date));
  };

  const selectedDateMissions = getMissionsForDate(selectedDate);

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
              Planning & Missions
            </h1>
            <p className="text-gray-500 mt-1">
              Gestion des missions et assignations
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowNewMissionModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle Mission</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Stats & Teams */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Missions Actives</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">
                {missions.filter((m) => m.status === "En cours").length}
              </p>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <CalendarIcon className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </motion.div>

        {teams.map((team, index) => (
          <motion.div
            key={team.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 + index * 0.1 }}
            className="bg-white p-6 rounded-xl shadow-sm border border-gray-100"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-600">{team.name}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {team.members}
                </p>
                <p className="text-xs text-gray-500 mt-1">membres</p>
              </div>
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: team.color }}
              />
            </div>
          </motion.div>
        ))}
      </div>

      {/* View Toggle */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.5 }}
        className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-gray-100"
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          <h2 className="text-lg font-semibold text-gray-900 min-w-[200px] text-center">
            {format(currentMonth, "MMMM yyyy", { locale: fr })}
          </h2>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-gray-600" />
          </button>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setView("calendar")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              view === "calendar"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Calendrier
          </button>
          <button
            onClick={() => setView("list")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              view === "list"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Liste
          </button>
        </div>
      </motion.div>

      {/* Calendar View */}
      {view === "calendar" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.6 }}
            className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6"
          >
            {/* Calendar Header */}
            <div className="grid grid-cols-7 gap-2 mb-4">
              {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((day) => (
                <div
                  key={day}
                  className="text-center text-sm font-semibold text-gray-600 py-2"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Days */}
            <div className="grid grid-cols-7 gap-2">
              {/* Empty cells for days before month starts */}
              {Array.from({
                length: (monthStart.getDay() + 6) % 7,
              }).map((_, i) => (
                <div key={`empty-${i}`} className="aspect-square" />
              ))}

              {/* Days of the month */}
              {daysInMonth.map((day, index) => {
                const dayMissions = getMissionsForDate(day);
                const isSelected = isSameDay(day, selectedDate);
                const isToday = isSameDay(day, new Date());

                return (
                  <motion.button
                    key={day.toString()}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, delay: index * 0.01 }}
                    onClick={() => setSelectedDate(day)}
                    className={`aspect-square p-2 rounded-lg border transition-all relative ${
                      isSelected
                        ? "border-blue-600 bg-blue-50"
                        : isToday
                        ? "border-blue-300 bg-blue-50/50"
                        : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    <span
                      className={`text-sm font-medium ${
                        isSelected
                          ? "text-blue-600"
                          : isToday
                          ? "text-blue-600"
                          : "text-gray-900"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                    {dayMissions.length > 0 && (
                      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                        {dayMissions.slice(0, 3).map((mission) => (
                          <div
                            key={mission.id}
                            className="w-1 h-1 rounded-full"
                            style={{ backgroundColor: mission.color }}
                          />
                        ))}
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>

          {/* Selected Day Missions */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.7 }}
            className="bg-white rounded-xl shadow-sm border border-gray-100 p-6"
          >
            <h3 className="font-semibold text-gray-900 mb-4">
              {format(selectedDate, "d MMMM yyyy", { locale: fr })}
            </h3>

            {selectedDateMissions.length > 0 ? (
              <div className="space-y-3">
                {selectedDateMissions.map((mission) => (
                  <motion.div
                    key={mission.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 rounded-lg border-l-4 bg-gray-50"
                    style={{ borderLeftColor: mission.color }}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-semibold text-gray-900 text-sm">
                        {mission.title}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          mission.priority === "Haute"
                            ? "bg-red-100 text-red-600"
                            : mission.priority === "Moyenne"
                            ? "bg-orange-100 text-orange-600"
                            : "bg-blue-100 text-blue-600"
                        }`}
                      >
                        {mission.priority}
                      </span>
                    </div>
                    <div className="space-y-1 text-xs text-gray-600">
                      <p className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {mission.agent}
                      </p>
                      <p className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {mission.startTime} - {mission.endTime}
                      </p>
                      <p className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {mission.location}
                      </p>
                    </div>
                    <div className="mt-2">
                      <span
                        className="inline-block px-2 py-0.5 rounded text-xs font-medium"
                        style={{
                          backgroundColor: `${mission.color}20`,
                          color: mission.color,
                        }}
                      >
                        {mission.status}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <CalendarIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p className="text-sm">Aucune mission planifiée</p>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* List View */}
      {view === "list" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.6 }}
          className="bg-white rounded-xl shadow-sm border border-gray-100"
        >
          <div className="p-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900">Toutes les Missions</h3>
          </div>
          <div className="divide-y divide-gray-100">
            {missions.map((mission, index) => (
              <motion.div
                key={mission.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div
                    className="w-1 h-16 rounded-full"
                    style={{ backgroundColor: mission.color }}
                  />
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h4 className="font-semibold text-gray-900">
                          {mission.title}
                        </h4>
                        <p className="text-sm text-gray-600 mt-0.5">
                          {format(mission.date, "d MMMM yyyy", { locale: fr })}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          mission.priority === "Haute"
                            ? "bg-red-100 text-red-600"
                            : mission.priority === "Moyenne"
                            ? "bg-orange-100 text-orange-600"
                            : "bg-blue-100 text-blue-600"
                        }`}
                      >
                        {mission.priority}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                      <span className="flex items-center gap-1">
                        <User className="w-4 h-4" />
                        {mission.agent}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {mission.startTime} - {mission.endTime}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {mission.location}
                      </span>
                    </div>
                    <div className="mt-2">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-xs font-medium"
                        style={{
                          backgroundColor: `${mission.color}20`,
                          color: mission.color,
                        }}
                      >
                        {mission.status}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* New Mission Modal */}
      {showNewMissionModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setShowNewMissionModal(false)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl p-6 max-w-lg w-full shadow-2xl"
          >
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              Nouvelle Mission
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Titre de la mission
                </label>
                <input
                  type="text"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  placeholder="Ex: Surveillance Zone A"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agent assigné
                </label>
                <select className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
                  <option>Jean Dupont</option>
                  <option>Marie Martin</option>
                  <option>Pierre Dubois</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Heure début
                  </label>
                  <input
                    type="time"
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Heure fin
                  </label>
                  <input
                    type="time"
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowNewMissionModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Annuler
                </button>
                <button className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                  Créer
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
