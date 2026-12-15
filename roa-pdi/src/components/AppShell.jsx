import { useState, useMemo } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Divider, Menu, MenuItem, Typography, Avatar, BottomNavigation,
  BottomNavigationAction, Paper, AppBar, Toolbar, useMediaQuery, useTheme,
} from '@mui/material';
import DashboardIcon     from '@mui/icons-material/Dashboard';
import AssignmentAddIcon from '@mui/icons-material/AssignmentAdd';
import ListAltIcon       from '@mui/icons-material/ListAlt';
import MenuBookIcon      from '@mui/icons-material/MenuBook';
import ForumIcon         from '@mui/icons-material/Forum';
import PeopleIcon        from '@mui/icons-material/People';
import BarChartIcon      from '@mui/icons-material/BarChart';
import WifiOffIcon       from '@mui/icons-material/WifiOff';
import LightModeIcon     from '@mui/icons-material/LightMode';
import DarkModeIcon      from '@mui/icons-material/DarkMode';
import TranslateIcon     from '@mui/icons-material/Translate';
import LogoutIcon        from '@mui/icons-material/Logout';
import { useTranslation } from 'react-i18next';
import { toggleLanguage } from '../i18n';
import { useAuth }       from '../contexts/AuthContext';
import { useConnection } from '../contexts/ConnectionContext';
import { useThemeMode }  from '../contexts/ThemeContext';
import { railColors }    from '../theme';
import BrandMark         from './BrandMark';

const DRAWER_WIDTH = 220;

// Two zones: the shop floor (daily work) and the office (administration).
// Technicians only ever match floor items, so they see no group labels on
// mobile and no office section anywhere.
const ALL_NAV_ITEMS = [
  { labelKey: 'nav.dashboard', Icon: DashboardIcon,     path: '/',                groupKey: 'nav.shopFloor', roles: ['admin', 'service_writer', 'technician'] },
  { labelKey: 'nav.newPdi',    Icon: AssignmentAddIcon, path: '/pdi/new',         groupKey: 'nav.shopFloor', roles: ['admin', 'service_writer'] },
  { labelKey: 'nav.reference', Icon: MenuBookIcon,      path: '/kb',              groupKey: 'nav.shopFloor', roles: ['admin', 'service_writer', 'technician'] },
  { labelKey: 'nav.qa',        Icon: ForumIcon,         path: '/qa',              groupKey: 'nav.shopFloor', roles: ['admin', 'service_writer', 'technician'] },
  { labelKey: 'nav.template',  Icon: ListAltIcon,       path: '/template',        groupKey: 'nav.office',    roles: ['admin', 'service_writer'] },
  { labelKey: 'nav.users',     Icon: PeopleIcon,        path: '/admin/users',     groupKey: 'nav.office',    roles: ['admin'] },
  { labelKey: 'nav.analytics', Icon: BarChartIcon,      path: '/admin/analytics', groupKey: 'nav.office',    roles: ['admin'] },
];

function isActive(itemPath, currentPath) {
  return itemPath === '/' ? currentPath === '/' : currentPath.startsWith(itemPath);
}

// ── Desktop side nav ──────────────────────────────────────────────────────────
function SideNav({ items, currentPath, navigate, userProfile, logout }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const { online }              = useConnection();
  const { mode, toggleMode }    = useThemeMode();
  const { t }                   = useTranslation();
  const rail = railColors(mode === 'dark');

  const groups = [...new Set(items.map((i) => i.groupKey))];

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: DRAWER_WIDTH,
          boxSizing: 'border-box',
          bgcolor: rail.bg,
          borderRight: `1px solid ${rail.border}`,
        },
      }}
    >
      {/* Official ROA badge + product name */}
      <Box sx={{ px: 2.5, pt: 2.5, pb: 2 }}>
        <BrandMark size={34} label="PDI" caption="Shop Manager" />
      </Box>

      <Divider sx={{ borderColor: rail.border }} />

      {/* Offline banner */}
      {!online && (
        <Box sx={{ px: 2.5, py: 1, display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'action.hover', borderBottom: `1px solid ${rail.border}` }}>
          <WifiOffIcon sx={{ fontSize: 13, color: 'warning.main' }} />
          <Typography variant="caption" sx={{ color: 'warning.main', fontWeight: 500, fontSize: 11 }}>
            {t('offline.rail')}
          </Typography>
        </Box>
      )}

      {/* Nav items, grouped */}
      <Box sx={{ flex: 1, pt: 0.5 }}>
        {groups.map((group) => (
          <Box key={group}>
            <Typography sx={{
              px: 2.5, pt: 1.75, pb: 0.5, display: 'block',
              fontSize: 10, fontWeight: 600, letterSpacing: 1.4,
              textTransform: 'uppercase', color: rail.text, opacity: 0.75,
            }}>
              {t(group)}
            </Typography>
            <List disablePadding>
              {items.filter((i) => i.groupKey === group).map((navItem) => {
                const { path } = navItem;
                const label = t(navItem.labelKey);
                const NavIcon = navItem.Icon;
                const active = isActive(path, currentPath);
                return (
                  <ListItem key={path} disablePadding sx={{ px: 1.25, py: 0.25 }}>
                    <ListItemButton
                      onClick={() => navigate(path)}
                      sx={{
                        pl: 1.5, pr: 1.5, py: 0.75,
                        borderRadius: 1.5,
                        bgcolor: active ? rail.activeBg : 'transparent',
                        '&:hover': { bgcolor: active ? rail.activeBg : 'action.hover' },
                      }}
                    >
                      <ListItemIcon sx={{ minWidth: 34, color: active ? rail.accent : rail.text }}>
                        <NavIcon sx={{ fontSize: 19 }} />
                      </ListItemIcon>
                      <ListItemText
                        primary={label}
                        primaryTypographyProps={{
                          fontSize: 13.5,
                          fontWeight: active ? 600 : 500,
                          color: active ? rail.textActive : rail.text,
                          letterSpacing: 0.1,
                        }}
                      />
                    </ListItemButton>
                  </ListItem>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>

      <Divider sx={{ borderColor: rail.border }} />

      {/* User row */}
      <Box
        onClick={(e) => setAnchorEl(e.currentTarget)}
        sx={{
          px: 2, py: 1.5,
          display: 'flex', alignItems: 'center', gap: 1.5,
          cursor: 'pointer',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <Avatar src={userProfile?.photoURL} sx={{ width: 30, height: 30, fontSize: 12, borderRadius: 1.5 }}>
          {userProfile?.displayName?.[0]}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{
            color: rail.textActive, fontWeight: 500, fontSize: 13, lineHeight: 1.3,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {userProfile?.displayName}
          </Typography>
          <Typography variant="caption" sx={{ color: rail.text, textTransform: 'capitalize', fontSize: 11 }}>
            {userProfile?.role?.replace('_', ' ')}
          </Typography>
        </Box>
      </Box>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <MenuItem onClick={() => { setAnchorEl(null); toggleLanguage(); }} dense>
          <TranslateIcon fontSize="small" sx={{ mr: 1.5 }} />{t('menu.switchLanguage')}
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { setAnchorEl(null); toggleMode(); }} dense>
          {mode === 'dark'
            ? <><LightModeIcon fontSize="small" sx={{ mr: 1.5 }} />{t('menu.lightMode')}</>
            : <><DarkModeIcon  fontSize="small" sx={{ mr: 1.5 }} />{t('menu.darkMode')}</>}
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => { setAnchorEl(null); logout(); }} dense>
          <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />{t('menu.signOut')}
        </MenuItem>
      </Menu>
    </Drawer>
  );
}

// ── Mobile top bar + bottom nav ───────────────────────────────────────────────
function MobileShell({ items, currentPath, navigate, userProfile, logout, children }) {
  const { online }           = useConnection();
  const { mode, toggleMode } = useThemeMode();
  const { t }                = useTranslation();
  const [anchorEl, setAnchorEl] = useState(null);
  const rail = railColors(mode === 'dark');

  const activePath = items.find((i) => isActive(i.path, currentPath))?.path ?? false;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{ bgcolor: rail.bg, borderBottom: `1px solid ${rail.border}` }}
      >
        <Toolbar sx={{ minHeight: 52 }}>
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
            <BrandMark
              size={28}
              label="PDI"
              caption={online ? null : t('offline.bar')}
            />
          </Box>

          <Avatar
            src={userProfile?.photoURL}
            onClick={(e) => setAnchorEl(e.currentTarget)}
            sx={{ width: 30, height: 30, fontSize: 12, cursor: 'pointer', borderRadius: 1.5 }}
          >
            {userProfile?.displayName?.[0]}
          </Avatar>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top',    horizontal: 'right' }}
          >
            <MenuItem dense disabled>
              <Typography variant="caption" color="text.secondary">{userProfile?.email}</Typography>
            </MenuItem>
            <Divider />
            <MenuItem onClick={() => { setAnchorEl(null); toggleLanguage(); }} dense>
              <TranslateIcon fontSize="small" sx={{ mr: 1.5 }} />{t('menu.switchLanguage')}
            </MenuItem>
            <Divider />
            <MenuItem onClick={() => { setAnchorEl(null); toggleMode(); }} dense>
              {mode === 'dark'
                ? <><LightModeIcon fontSize="small" sx={{ mr: 1.5 }} />{t('menu.lightMode')}</>
                : <><DarkModeIcon  fontSize="small" sx={{ mr: 1.5 }} />{t('menu.darkMode')}</>}
            </MenuItem>
            <Divider />
            <MenuItem onClick={() => { setAnchorEl(null); logout(); }} dense>
              <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />{t('menu.signOut')}
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* No overflow on this wrapper: the window is the scroller, and an
          overflow:auto ancestor that never actually scrolls silently breaks
          position:sticky for everything inside it (the checklist jump bar). */}
      <Box sx={{ flex: 1, p: 2, pb: 'calc(72px + env(safe-area-inset-bottom))' }}>
        {children}
      </Box>

      <Paper
        elevation={0}
        sx={{
          position: 'fixed', bottom: 0, left: 0, right: 0,
          borderTop: '1px solid', borderColor: 'divider',
          borderRadius: 0,
          zIndex: (t) => t.zIndex.appBar,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <BottomNavigation
          value={activePath}
          onChange={(_, path) => navigate(path)}
          // No showLabels: with up to 7 items (admin) on a phone the labels
          // overlap. Unselected items are icon-only; the active one shows its
          // label, kept on one line and ellipsized so it can never overlay a
          // neighbor.
        >
          {items.map((navItem) => {
            const NavIcon = navItem.Icon;
            return (
              <BottomNavigationAction
                key={navItem.path}
                label={t(navItem.labelKey)}
                value={navItem.path}
                icon={<NavIcon />}
                sx={{
                  '&.Mui-selected': { color: 'primary.main' },
                  minWidth: 0,
                  px: 0.5,
                  '& .MuiBottomNavigationAction-label': {
                    fontSize: 11,
                    maxWidth: '100%',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    '&.Mui-selected': { fontSize: 11 },
                  },
                }}
              />
            );
          })}
        </BottomNavigation>
      </Paper>
    </Box>
  );
}

// ── Root shell ────────────────────────────────────────────────────────────────
export default function AppShell() {
  const { userProfile, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const theme     = useTheme();

  const isMobile = useMediaQuery(theme.breakpoints.down('md'), { defaultMatches: true });

  const items = useMemo(
    () => ALL_NAV_ITEMS.filter((i) => i.roles.includes(userProfile?.role)),
    [userProfile?.role],
  );

  if (isMobile) {
    return (
      <MobileShell
        items={items}
        currentPath={location.pathname}
        navigate={navigate}
        userProfile={userProfile}
        logout={logout}
      >
        <Outlet />
      </MobileShell>
    );
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <SideNav
        items={items}
        currentPath={location.pathname}
        navigate={navigate}
        userProfile={userProfile}
        logout={logout}
      />
      <Box component="main" sx={{ flex: 1, p: 3, minWidth: 0 }}>
        <Outlet />
      </Box>
    </Box>
  );
}
