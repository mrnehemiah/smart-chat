// Smart Chat — clean rebuild entry point.
document.documentElement.dataset.app = "smart-chat";
const status = document.querySelector(".status-card");
if (status) status.setAttribute("aria-live", "polite");
console.info("Smart Chat clean foundation loaded.");