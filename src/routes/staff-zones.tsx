import { createFileRoute } from "@tanstack/react-router";
import { StaffZonesShell } from "@/components/staff/StaffZonesShell";

export const Route = createFileRoute("/staff-zones")({
  head: () => ({
    meta: [{ title: "Staff Zones · JAGUAR SPK" }, { name: "robots", content: "noindex" }],
  }),
  component: StaffZonesPage,
});

function StaffZonesPage() {
  return <StaffZonesShell />;
}
