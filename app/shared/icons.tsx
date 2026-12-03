/**
 * Icon registry — lucide-react is the ONLY icon set in the portal.
 * (`@mui/icons-material` is banned by ESLint; see eslint.config.mjs.)
 *
 * Rules
 *  - Import semantic icons from here (`AppIcon.Edit`, `<Icon name="edit" />`) rather than
 *    picking a lucide glyph ad hoc, so the same action always has the same glyph.
 *  - Sizes come from `iconSize` in app/theme.ts: 14 inline/meta, 16 buttons & table actions,
 *    18 navigation & headers, 20 page-title tiles, 24 empty states. Stroke is always ICON_STROKE.
 *  - Outline glyphs only (lucide is outline by design) — no filled variants.
 */
import React from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  RefreshCw,
  ListFilter,
  Download,
  Upload,
  Search,
  X,
  Check,
  Copy,
  ExternalLink,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  ArrowLeft,
  ArrowUpDown,
  Settings,
  Bell,
  LogOut,
  Moon,
  Sun,
  Menu,
  CircleCheck,
  CircleAlert,
  TriangleAlert,
  Info,
  Circle,
  CircleDashed,
  Clock,
  FilePen,
  Archive,
  Inbox,
  SearchX,
  ServerCrash,
  ShieldAlert,
  Lock,
  Building2,
  Users,
  UserRound,
  Mail,
  Phone,
  MapPin,
  Globe,
  Image as ImageIcon,
  CalendarDays,
  Database,
  KeyRound,
  Handshake,
  Rocket,
  Layers,
  MessageSquareText,
  FileText,
  LineChart,
  Scale,
  Rows3,
  Rows4,
  StretchHorizontal,
  SlidersHorizontal,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { ICON_STROKE, iconSize } from "@/app/theme";

export const AppIcon = {
  // actions
  Add: Plus,
  Edit: Pencil,
  Delete: Trash2,
  View: Eye,
  Refresh: RefreshCw,
  Filter: ListFilter,
  Export: Download,
  Import: Upload,
  Upload,
  Search,
  Close: X,
  Check,
  Copy,
  ExternalLink,
  More: MoreHorizontal,
  Sort: ArrowUpDown,
  Back: ArrowLeft,
  Settings,
  Columns: SlidersHorizontal,
  // chevrons
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  CollapseSidebar: ChevronsLeft,
  ExpandSidebar: ChevronsRight,
  // shell
  Notifications: Bell,
  SignOut: LogOut,
  ThemeDark: Moon,
  ThemeLight: Sun,
  Menu,
  // feedback
  Success: CircleCheck,
  Error: CircleAlert,
  Warning: TriangleAlert,
  Info,
  // states
  Empty: Inbox,
  NoResults: SearchX,
  LoadFailed: ServerCrash,
  AccessDenied: ShieldAlert,
  Locked: Lock,
  // density
  DensityCompact: Rows4,
  DensityStandard: Rows3,
  DensityComfortable: StretchHorizontal,
  // domain
  Client: Building2,
  Team: Users,
  User: UserRound,
  Email: Mail,
  Phone,
  Address: MapPin,
  Website: Globe,
  Image: ImageIcon,
  Calendar: CalendarDays,
  Database,
  Auth: KeyRound,
  Partner: Handshake,
  Deployment: Rocket,
  Products: Layers,
} satisfies Record<string, LucideIcon>;

/** Icons referenced by name from shared constants (status + product metadata). */
export const NamedIcon: Record<string, LucideIcon> = {
  "status.active": CircleCheck,
  "status.inactive": Circle,
  "status.pending": Clock,
  "status.draft": FilePen,
  "status.error": CircleAlert,
  "status.warning": TriangleAlert,
  "status.archived": Archive,
  "status.unknown": CircleDashed,
  "product.engage": MessageSquareText,
  "product.docs": FileText,
  "product.insights": LineChart,
  "product.reconciliation": Scale,
};

export type IconSizeToken = keyof typeof iconSize;

export interface IconProps extends Omit<LucideProps, "size" | "ref"> {
  /** Registry icon component, or a NamedIcon key. */
  icon: LucideIcon | string;
  size?: IconSizeToken | number;
}

/** Renders a registry icon at a standard size/stroke. `aria-hidden` unless `aria-label` is given. */
export function Icon({ icon, size = "md", strokeWidth = ICON_STROKE, ...rest }: IconProps) {
  const Glyph = typeof icon === "string" ? NamedIcon[icon] ?? CircleDashed : icon;
  const px = typeof size === "number" ? size : iconSize[size];
  const labelled = "aria-label" in rest && rest["aria-label"];
  return <Glyph size={px} strokeWidth={strokeWidth} aria-hidden={labelled ? undefined : true} focusable={false} {...rest} />;
}

export { ICON_STROKE, iconSize };
