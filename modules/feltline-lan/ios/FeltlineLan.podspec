Pod::Spec.new do |s|
  s.name = 'FeltlineLan'
  s.version = '1.0.0'
  s.summary = 'Local table transport for FELTLINE'
  s.author = 'FELTLINE'
  s.homepage = 'https://github.com/John-Pablo-void/Project-Feltline'
  s.license = { :type => 'Proprietary' }
  s.source = { :git => s.homepage + '.git' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Network'
  s.source_files = '**/*.swift'
end
