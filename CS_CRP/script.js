/**
 * Homework 10 Project 6: ADC Live Sensor Scope and Noise Filter
 * Handles graceful display if embedded/screenshot.jpg fails to load.
 * Does not fabricate screenshots or simulated sensor data.
 */

document.addEventListener('DOMContentLoaded', () => {
  const screenshotImg = document.getElementById('projectScreenshot');
  const screenshotMissing = document.getElementById('screenshotMissing');

  if (!screenshotImg || !screenshotMissing) {
    return;
  }

  const showMissingNotice = () => {
    screenshotImg.hidden = true;
    screenshotMissing.hidden = false;
  };

  const showScreenshot = () => {
    screenshotImg.hidden = false;
    screenshotMissing.hidden = true;
  };

  screenshotImg.addEventListener('error', showMissingNotice);
  screenshotImg.addEventListener('load', showScreenshot);

  // Handle cached failure/success states that finished before listener attachment
  if (screenshotImg.complete) {
    if (screenshotImg.naturalWidth === 0) {
      showMissingNotice();
    } else {
      showScreenshot();
    }
  }
});
