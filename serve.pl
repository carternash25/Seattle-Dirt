#!/usr/bin/perl
# Tiny static file server for Seattle Dirt Life (no dependencies — macOS ships Perl).
# Usage: perl serve.pl [port]   then open http://localhost:8080
use strict; use warnings;
use IO::Socket::INET;
use File::Basename qw(dirname);
use Cwd qw(abs_path);
my $port = shift || 8080;
my $root = dirname(abs_path($0));
my %MIME = (html => 'text/html; charset=utf-8', js => 'text/javascript; charset=utf-8', mjs => 'text/javascript', css => 'text/css; charset=utf-8',
  json => 'application/json', png => 'image/png', jpg => 'image/jpeg', jpeg => 'image/jpeg', gif => 'image/gif', svg => 'image/svg+xml',
  webp => 'image/webp', ico => 'image/x-icon', wav => 'audio/wav', mp3 => 'audio/mpeg', ogg => 'audio/ogg', glb => 'model/gltf-binary', gltf => 'model/gltf+json', md => 'text/plain; charset=utf-8', txt => 'text/plain');
my $srv = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $port, Proto => 'tcp', Listen => 64, ReuseAddr => 1)
  or die "Can't listen on port $port: $!\n";
$| = 1;
print "Seattle Dirt Life is running at http://localhost:$port  (Ctrl+C to stop)\n";
$SIG{PIPE} = 'IGNORE';
$SIG{CHLD} = 'IGNORE';
while (my $c = $srv->accept) {
  my $pid = fork();
  if (!defined $pid || $pid) { close $c; next; }
  my $req = <$c> // '';
  while (my $l = <$c>) { last if $l =~ /^\r?\n$/; }
  my ($method, $path) = $req =~ m{^(GET|HEAD) (\S+)};
  if (!$method) { print $c "HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"; close $c; exit 0; }
  $path =~ s/[?#].*//;
  $path =~ s/%([0-9A-Fa-f]{2})/chr(hex($1))/eg;
  $path = '/index.html' if $path eq '/';
  my $file = "$root$path";
  my $ok = $path !~ /\.\./ && -f $file;
  if ($ok) {
    my ($ext) = $file =~ /\.([^.\/]+)$/;
    my $type = $MIME{lc($ext // '')} // 'application/octet-stream';
    open(my $fh, '<:raw', $file);
    my $size = -s $file;
    print $c "HTTP/1.1 200 OK\r\nContent-Type: $type\r\nContent-Length: $size\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n";
    if ($method eq 'GET') { local $/; my $d = <$fh>; print $c $d; }
    close $fh;
  } else {
    my $m = "404 Not Found: $path";
    print $c "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: " . length($m) . "\r\nConnection: close\r\n\r\n$m";
  }
  close $c;
  exit 0;
}
