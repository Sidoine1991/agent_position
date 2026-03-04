// Gestionnaire d'événements pour les onglets du planning
document.addEventListener('DOMContentLoaded', function() {
    // Gérer les onglets pour basculer entre vue hebdomadaire et mensuelle
    const weekTab = document.getElementById('week-view-tab');
    const monthTab = document.getElementById('month-view-tab');

    if (weekTab) {
        weekTab.addEventListener('shown.bs.tab', function (event) {
            console.log('Vue hebdomadaire activée');
            if (typeof loadWeek === 'function') {
                loadWeek();
            }
        });
    }

    if (monthTab) {
        monthTab.addEventListener('shown.bs.tab', function (event) {
            console.log('Vue mensuelle activée');
            if (typeof loadMonth === 'function') {
                loadMonth();
            }
        });
    }
});
