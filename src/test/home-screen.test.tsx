import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";

vi.mock("@/lib/world", async (original) => ({
  ...await original<typeof import("@/lib/world")>(),
  loadWorld: () => Promise.resolve({ countries: [], height: 1000 }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset["theme"];
  document.documentElement.removeAttribute("style");
});

async function renderHome() {
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

it("offers exactly the three main destinations", async () => {
  await renderHome();
  const navigation = await screen.findByRole("navigation", { name: "Navegação principal" });
  const links = within(navigation).getAllByRole("link");
  expect(links).toHaveLength(3);
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["/?view=editor", "/?view=maps", "/studio"]);
});

it("opens site customization and applies both light and dark themes", async () => {
  await renderHome();
  fireEvent.click(await screen.findByRole("button", { name: "Personalização" }));
  fireEvent.click(await screen.findByRole("button", { name: "Tema claro" }));
  expect(document.documentElement.dataset["theme"]).toBe("light");
  expect(localStorage.getItem("eyw-theme")).toBe("light");
  fireEvent.click(screen.getByRole("button", { name: "Tema escuro" }));
  await waitFor(() => expect(document.documentElement.dataset["theme"]).toBe("dark"));
  expect(localStorage.getItem("eyw-theme")).toBe("dark");
});
