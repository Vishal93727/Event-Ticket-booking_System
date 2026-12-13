import { AuthProvider } from "./ticketnest-legacy/auth";
import { ToastProvider } from "./ticketnest-legacy/toast";
import TicketNestApp from "./ticketnest-legacy/App";
import "./ticketnest-legacy/index.css";

const TicketNestLegacyPage: React.FC = () => (
  <AuthProvider>
    <ToastProvider>
      <TicketNestApp />
    </ToastProvider>
  </AuthProvider>
);

export default TicketNestLegacyPage;