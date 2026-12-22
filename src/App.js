import Routers from "./Routers";
import "./App.css";
import "./global.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "bootstrap-icons/font/bootstrap-icons.css";
import { Toaster } from "react-hot-toast";
import { BrowserRouter as Router } from "react-router-dom"; // Import Router here
import SessionHandler from "./services/sessionHandler";

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        {" "}
        {/* Wrap the entire app inside Router */}
        <SessionHandler>
          <div className="App">
            <Routers />
          </div>
        </SessionHandler>
      </Router>
      <Toaster
        position="top-right"
        toastOptions={{ error: { duration: 10000 } }}
      />
    </QueryClientProvider>
  );
}

export default App;
