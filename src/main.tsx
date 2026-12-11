import { createRoot } from 'react-dom/client';
import './theme';
import App from './App';
import './styles.css';
import './night.css';

createRoot(document.getElementById('root')!).render(<App />);
