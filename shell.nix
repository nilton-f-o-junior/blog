{ pkgs ? import <nixpkgs> {} }:

pkgs.mkShell {
  buildInputs = with pkgs; [
    nodejs_22
    chromium   # usado pelo build.js para gerar os PDFs
    live-server
  ];

  shellHook = ''
    echo "=================================================="
    echo "⚡ Ambiente pronto: Node, Chromium e live-server"
    echo "=================================================="
    echo "1) npm install        (só na primeira vez)"
    echo "2) npm run build      → gera dist/ (HTML + PDFs)"
    echo "3) live-server dist   → abre o site com auto-reload"
    echo "=================================================="
  '';
}
