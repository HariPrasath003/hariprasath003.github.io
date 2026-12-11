(() => {
  "use strict";

  const terminal = document.querySelector("#terminal-console");
  const summary = terminal.querySelector("summary");
  const input = document.querySelector("#terminal-input");
  const output = document.querySelector("#terminal-output");
  const links = {
    about: "#about",
    experience: "#experience",
    skills: "#technology",
    projects: "#work",
    contact: "#contact",
    github: "https://github.com/HariPrasath003"
  };
  const descriptions = {
    about: () => document.querySelector("#about .about-copy p").textContent,
    experience: () => [...document.querySelectorAll(".experience-entry")].map(
      (entry) => entry.querySelector("h3").textContent + " · " + entry.querySelector(".eyebrow").textContent
    ).join("\n"),
    skills: () => [...document.querySelectorAll(".skill-group h3")].map((heading) => heading.textContent).join(" · "),
    projects: () => [...cards.values()].map((card) => card.querySelector("h3").textContent).join(" · "),
    contact: () => "Connect about Android, compatibility testing or developer collaboration.",
    github: () => "HariPrasath003"
  };
  const cards = new Map([...document.querySelectorAll("[data-project]")].map((button) => [
    button.dataset.project, button.closest(".project-card")
  ]));
  const commands = ["help", ...Object.keys(links), ...cards.keys(), "clear"];
  const previous = [];
  let historyIndex = 0;
  let draft = "";

  function run(raw) {
    const command = raw.trim().toLowerCase();
    if (!command) return;
    previous.push(raw.trim());
    if (previous.length > 50) previous.shift();
    historyIndex = previous.length;
    draft = "";
    input.value = "";
    if (command === "clear") {
      output.replaceChildren();
      return;
    }

    const entry = document.createElement("p");
    const prompt = document.createElement("strong");
    prompt.textContent = "$ " + raw.trim();
    const response = document.createElement("span");
    let target;
    if (command === "help") {
      response.textContent = commands.join(" · ");
    } else if (cards.has(command)) {
      response.textContent = cards.get(command).querySelector(".project-description").textContent.trim();
      target = "#project/" + command;
    } else if (Object.hasOwn(descriptions, command)) {
      response.textContent = descriptions[command]();
      target = links[command];
    } else {
      response.textContent = "Unknown command. Try help to see the available commands.";
    }
    entry.append(prompt, response);
    if (target) {
      const link = document.createElement("a");
      link.href = target;
      link.textContent = cards.has(command) ? "Open project details" : "Open " + command;
      entry.append(link);
    }
    if (output.childElementCount >= 25) output.firstElementChild.remove();
    output.append(entry);
    output.scrollTop = output.scrollHeight;
  }

  document.querySelector("#terminal-form").addEventListener("submit", (event) => {
    event.preventDefault();
    run(input.value);
  });
  terminal.querySelectorAll("[data-command]").forEach((button) => {
    button.addEventListener("click", () => {
      run(button.dataset.command);
      input.focus();
    });
  });
  input.addEventListener("keydown", (event) => {
    if (!previous.length || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    if (historyIndex === previous.length) draft = input.value;
    historyIndex = Math.max(0, Math.min(previous.length, historyIndex + (event.key === "ArrowUp" ? -1 : 1)));
    input.value = previous[historyIndex] ?? draft;
  });
  function close() {
    terminal.open = false;
    summary.focus();
  }
  document.querySelector("#terminal-close").addEventListener("click", close);
  terminal.addEventListener("keydown", (event) => {
    if (terminal.open && event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });
})();
