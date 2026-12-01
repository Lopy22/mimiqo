# Proposal: animated Mimiq art

This is not deployed. The Mimiq contract on testnet still returns the still SVG from the code that was already deployed.

`contracts/src/MimiqAnimated.sol` builds an SVG with SMIL (`<animate>`) so a wallet that keeps animation shows a breathing body and a blink. The color comes from the token id, the same way a tier palette would.

A later upgrade can switch `tokenURI` to this art, or return the animated SVG as the image. Some wallets strip SMIL and will show a still frame. The website portraits are a separate canvas animation and do not depend on this contract.

Do not redeploy the Bay or the current Mimiq for this proposal.
