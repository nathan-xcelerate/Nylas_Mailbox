import React from 'react';
import {
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Button,
} from '@mui/material';
import {
  Inbox as InboxIcon,
  Send as SendIcon,
  Delete as DeleteIcon,
  Drafts as DraftsIcon,
  Add as AddIcon,
} from '@mui/icons-material';

const FolderNavigation = ({ folder, onFolderChange, onCompose, unreadCounts = {} }) => {
  const folderItems = [
    { id: 'inbox', label: 'Inbox', icon: <InboxIcon /> },
    { id: 'sent', label: 'Sent Items', icon: <SendIcon /> },
    { id: 'drafts', label: 'Drafts', icon: <DraftsIcon /> },
    { id: 'deleted', label: 'Deleted Items', icon: <DeleteIcon /> },
  ];

  return (
    <Box
      sx={{
        width: '230px',
        flexShrink: 0,
        borderRight: '1px solid #e0e0e0',
        backgroundColor: '#ffffff',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ p: 2, pb: 1.5 }}>
        <Button
          color="primary"
          variant="contained"
          startIcon={<AddIcon />}
          onClick={onCompose}
          fullWidth
          sx={{
            textTransform: 'none',
            fontWeight: 500,
            py: 1,
          }}
        >
          New Email
        </Button>
      </Box>
      <List sx={{ p: 1.5, pt: 1 }}>
        {folderItems.map((item) => {
          const unreadCount = unreadCounts[item.id] || 0;
          const isSelected = folder === item.id;
          
          return (
            <ListItem key={item.id} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                selected={isSelected}
                onClick={() => onFolderChange(item.id)}
                sx={{
                  py: 1.5,
                  px: 2,
                  borderRadius: '8px',
                  '&.Mui-selected': {
                    backgroundColor: '#F5F7FA',
                    color: 'text.primary',
                    '&:hover': {
                      backgroundColor: '#F5F7FA',
                    },
                    '& .MuiListItemIcon-root': {
                      color: '#009CB8',
                    },
                  },
                  '&:hover': {
                    backgroundColor: '#f5f5f5',
                  },
                }}
              >
              <ListItemIcon
                sx={{
                  color: isSelected ? '#009CB8' : '#666',
                  minWidth: 36,
                }}
              >
                {item.icon}
              </ListItemIcon>
              <ListItemText 
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: '14px',
                  fontWeight: isSelected ? 600 : 400,
                  color: 'text.primary',
                }}
              />
              {unreadCount > 0 && (
                <Box
                  sx={{
                    minWidth: '20px',
                    height: '20px',
                    borderRadius: '10px',
                    backgroundColor: '#009CB8',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 600,
                    px: 0.5,
                    ml: 'auto',
                  }}
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Box>
              )}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
};

export default FolderNavigation;

