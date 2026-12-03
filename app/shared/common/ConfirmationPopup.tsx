import { Popper, Stack } from "@mui/material";
import { TriangleAlert } from "lucide-react";
import { AppButton } from "@/app/shared/common/ActionButton";
import React, { ReactElement, useState } from 'react';

import type { PopperProps } from '@mui/material/Popper';

interface PopupProps {
  component: ReactElement;
  popperContent: string;
  onPop?: () => void;
  filledButtonName: string;
  showFooterButtons?: boolean;
  placement?: PopperProps['placement'];
  fontSize?: string | number;
}

const ConfirmationPopup: React.FC<PopupProps> = ({
  component,
  popperContent,
  onPop,
  filledButtonName,
  showFooterButtons = true,
  placement = 'top-start',
}) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleClose = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(anchorEl ? null : event.currentTarget);
  };

  const open = Boolean(anchorEl);
  const yesFirst = filledButtonName?.toLowerCase() === "yes";
  const id = open ? 'custom-popper' : undefined;

  return (
    <Stack>
      {/* Icon trigger */}
      <Stack
        onClick={handleClose}
        style={{
          display: 'inline-block',
          cursor: 'pointer',
        }}
      >
        {component}
      </Stack>

      <Popper
        id={id}
        open={open}
        anchorEl={anchorEl}
        placement={placement}
        sx={{ zIndex: 1300, maxWidth: { xs: "90%", sm: 360 } }}
      >
        <div role="alertdialog" aria-label="Confirm" className="my-1.5 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_20px_44px_-16px_rgba(15,30,54,0.35)] dark:border-[#303b4c] dark:bg-[#161b22]">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#fff0ec] text-[#d63d28] dark:bg-[#f4513b]/15 dark:text-[#ff9c8f]"><TriangleAlert size={16} /></span>
            <p className="m-0 pt-0.5 text-[13px] leading-5 text-[#334155] dark:text-[#cbd5e1]">{popperContent}</p>
          </div>
          <div className="mt-3.5 flex justify-end gap-2">
            {showFooterButtons ? (
              <>
                <AppButton variant={yesFirst ? "secondary" : "primary"} size="sm" onClick={handleClose}>No</AppButton>
                <AppButton variant={yesFirst ? "primary" : "secondary"} size="sm" onClick={(event) => { event.stopPropagation(); onPop?.(); setAnchorEl(null); }}>Yes</AppButton>
              </>
            ) : <AppButton variant="secondary" size="sm" onClick={handleClose}>Ok</AppButton>}
          </div>
        </div>
      </Popper>
    </Stack>
  );
};

export default ConfirmationPopup;