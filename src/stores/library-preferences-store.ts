import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LibraryStatus } from "@/lib/api";
import { libraryStatuses } from "@/lib/library";

export type LibraryViewMode = "cards" | "list";
export type LibraryStatusFilter = "all" | LibraryStatus;
export type LibraryPage = "discover" | "mine" | "charts" | "calendar";
export type CalendarView = "month" | "week";
export type LibrarySort = "updated" | "title" | "year";

const sorts: LibrarySort[] = ["updated", "title", "year"];

type LibraryPreferences = {
  status: LibraryStatusFilter;
  view: LibraryViewMode;
  sort: LibrarySort;
  page: LibraryPage;
  calendarView: CalendarView;
  setStatus: (status: LibraryStatusFilter) => void;
  setView: (view: LibraryViewMode) => void;
  setSort: (sort: LibrarySort) => void;
  setPage: (page: LibraryPage) => void;
  setCalendarView: (calendarView: CalendarView) => void;
};

export const useLibraryPreferencesStore = create<LibraryPreferences>()(
  persist(
    (set) => ({
      status: "current",
      view: "list",
      sort: "updated",
      page: "discover",
      calendarView: "month",
      setStatus: (status) => set({ status }),
      setView: (view) => set({ view }),
      setSort: (sort) => set({ sort }),
      setPage: (page) => set({ page }),
      setCalendarView: (calendarView) => set({ calendarView }),
    }),
    {
      name: "library-preferences",
      partialize: ({ status, view, sort, calendarView }) => ({
        status,
        view,
        sort,
        calendarView,
      }),
      skipHydration: true,
      merge: (saved, current) => {
        if (!saved || typeof saved !== "object") return current;
        const values = saved as Partial<LibraryPreferences>;
        return {
          ...current,
          status: values.status && ["all", ...libraryStatuses].includes(values.status)
            ? values.status : current.status,
          view: values.view === "cards" || values.view === "list"
            ? values.view : current.view,
          sort: values.sort && sorts.includes(values.sort) ? values.sort : current.sort,
          calendarView: values.calendarView === "month" || values.calendarView === "week"
            ? values.calendarView : current.calendarView,
        };
      },
    },
  ),
);
