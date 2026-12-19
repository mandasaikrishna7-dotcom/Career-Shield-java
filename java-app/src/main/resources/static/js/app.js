document.addEventListener("DOMContentLoaded", () => {
    const checkBtn = document.getElementById("checkHealthBtn");
    const output = document.getElementById("healthOutput");

    if (!checkBtn || !output) {
        return;
    }

    checkBtn.addEventListener("click", async () => {
        output.classList.remove("d-none");
        output.textContent = "Checking /api/health...";
        try {
            const response = await fetch("/api/health", {
                headers: { Accept: "application/json" },
            });
            const data = await response.json();
            output.textContent = JSON.stringify(data, null, 2);
        } catch (err) {
            output.textContent = "Health check failed: " + (err instanceof Error ? err.message : String(err));
        }
    });
});
