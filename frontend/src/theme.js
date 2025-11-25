import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  typography: {
    fontFamily: '"Inter", "Helvetica", "Arial", sans-serif',
  },
  palette: {
    primary: {
      main: '#009CB8',
      light: '#33B0C8',
      dark: '#006D82',
      contrastText: '#ffffff',
    },
  },
});

export default theme;

