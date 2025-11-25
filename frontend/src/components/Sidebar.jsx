import React from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  IconButton,
} from '@mui/material';
import { 
  Dashboard as DashboardIcon,
  AddCircle as AddCircleIcon,
  Folder as FolderIcon,
  Email as EmailIcon,
  FolderOpen as FolderOpenIcon,
  Assignment as AssignmentIcon,
  CalendarToday as CalendarTodayIcon,
  Contacts as ContactsIcon,
  Settings as SettingsIcon,
  Assessment as AssessmentIcon,
  AccessTime as AccessTimeIcon,
  Extension as ExtensionIcon,
  Analytics as AnalyticsIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';

const drawerWidth = 280;
const collapsedWidth = 64;

const Sidebar = ({ collapsed, onCollapseChange }) => {
  const mainMenuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
    { id: 'new-master-job', label: 'New Master Job', icon: <AddCircleIcon /> },
    { id: 'master-jobs', label: 'Master Jobs', icon: <FolderIcon /> },
    { id: 'email', label: 'Email', icon: <EmailIcon /> },
    { id: 'files', label: 'Files', icon: <FolderOpenIcon /> },
    { id: 'tasks', label: 'Tasks', icon: <AssignmentIcon /> },
    { id: 'scheduler', label: 'Scheduler', icon: <CalendarTodayIcon /> },
    { id: 'crm', label: 'CRM', icon: <ContactsIcon /> },
    { id: 'admin-settings', label: 'Admin Settings', icon: <SettingsIcon /> },
    { id: 'reports', label: 'Reports', icon: <AssessmentIcon /> },
    { id: 'time-tracking', label: 'Time Tracking', icon: <AccessTimeIcon /> },
    { id: 'integrations', label: 'Integrations', icon: <ExtensionIcon /> },
    { id: 'analytics', label: 'Analytics', icon: <AnalyticsIcon /> },
  ];

  const currentWidth = collapsed ? collapsedWidth : drawerWidth;

  return (
      <Drawer
        variant="permanent"
        sx={{
          width: currentWidth,
          flexShrink: 0,
          transition: 'width 0.3s',
          '& .MuiDrawer-paper': {
            width: currentWidth,
            boxSizing: 'border-box',
            backgroundColor: '#26282E',
            boxShadow: '2px 0 4px rgba(0,0,0,0.1)',
            borderRight: 'none',
            transition: 'width 0.3s',
            overflowX: 'hidden',
          },
        }}
      >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Logo Section */}
        <Box
          sx={{
            p: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            minHeight: '80px',
          }}
        >
          {!collapsed && (
            <img
              src="https://excel.xceleraterestoration.com/assets/images/xcelerate-logo-text-white.png"
              alt="Xcelerate Logo"
              style={{ maxHeight: '42px', width: 'auto' }}
            />
          )}
        </Box>

        {/* Collapse Toggle Button */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            p: 1,
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <IconButton
            onClick={() => onCollapseChange(!collapsed)}
            sx={{
              color: '#CBD0D9',
              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
              },
            }}
          >
            {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
          </IconButton>
        </Box>

        {/* Menu Items */}
        <Box sx={{ overflow: 'auto', flex: 1, px: 1, py: 1 }}>
          <List sx={{ p: 0 }}>
            {mainMenuItems.map((item) => (
              <ListItem key={item.id} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  selected={item.id === 'email'}
                  sx={{
                    color: '#CBD0D9',
                    minHeight: 48,
                    px: collapsed ? 1.5 : 2,
                    borderRadius: '8px',
                    fontFamily: 'Inter, sans-serif',
                    '&.Mui-selected': {
                      backgroundColor: '#009CB8',
                      color: 'white',
                      borderRadius: '8px',
                      '&:hover': {
                        backgroundColor: '#009CB8',
                      },
                      '& .MuiListItemIcon-root': {
                        color: 'white',
                      },
                    },
                    '&:hover': {
                      backgroundColor: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      color: item.id === 'email' ? 'white' : '#CBD0D9',
                      minWidth: collapsed ? 0 : 40,
                      justifyContent: 'center',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  {!collapsed && (
                    <ListItemText 
                      primary={item.label}
                      primaryTypographyProps={{
                        fontFamily: 'Inter, sans-serif',
                        fontSize: '14px',
                      }}
                    />
                  )}
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Box>
      </Box>
    </Drawer>
  );
};

export default Sidebar;

