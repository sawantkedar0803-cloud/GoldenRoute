import { Ambulance, BarChart3, Building2, FlaskConical, LayoutDashboard, type LucideIcon, Radio } from "lucide-react";

export type NavBadge = "new" | "updated" | "soon";

export interface NavSubItem {
  id: string;
  title: string;
  url: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

interface NavItemBase {
  id: string;
  title: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

export interface NavMainLinkItem extends NavItemBase {
  url: string;
  subItems?: never;
}

export interface NavMainParentItem extends NavItemBase {
  subItems: NavSubItem[];
}

export type NavMainItem = NavMainLinkItem | NavMainParentItem;

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    label: "Operations",
    items: [
      {
        id: "default",
        title: "Overview",
        url: "/dashboard/default",
        icon: LayoutDashboard,
      },
      {
        id: "ambulance",
        title: "Ambulance Console",
        url: "/dashboard/ambulance",
        icon: Ambulance,
      },
      {
        id: "hospital",
        title: "Hospital Dashboard",
        url: "/dashboard/hospital",
        icon: Building2,
      },
      {
        id: "control-room",
        title: "Control Room",
        url: "/dashboard/control-room",
        icon: Radio,
      },
    ],
  },
  {
    id: 2,
    label: "Intelligence",
    items: [
      {
        id: "simulation",
        title: "Simulation Lab",
        url: "/dashboard/simulation",
        icon: FlaskConical,
      },
      {
        id: "performance",
        title: "Analytics",
        url: "/dashboard/performance",
        icon: BarChart3,
      },
    ],
  },
];
