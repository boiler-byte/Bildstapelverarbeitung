/** Einstiegspunkt. Wird zuletzt als klassisches <script> geladen. */
(function (App) {
  'use strict';
    App.exporter.renderResizeList();
    App.gallery.renderGallery();
    App.batch.updateAvailability();
    App.exporter.init();
})(window.Bildstapel);
