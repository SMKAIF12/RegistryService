import { redirect } from "next/navigation";

/** /registry opens My tasks: what the signed-in user can act on now. */
export default function RegistryHome() {
  redirect("/registry/tasks");
}
